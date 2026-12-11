import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Kiểm `public/push-sw.js` — phần chạy TRONG service worker, nơi thông báo thật sự được hiện ra.
//
// File đó không import được như module thường (nó dùng `self`/`clients` toàn cục và được nhập vào
// service worker của workbox qua importScripts). Nên ở đây nạp mã nguồn rồi chạy trong một môi
// trường giả: bắt được 2 trình xử lý sự kiện và gọi chúng như trình duyệt sẽ gọi.
//
// Đáng kiểm vì đây là đoạn mã KHÔNG bao giờ chạy lúc phát triển bình thường: nó chỉ chạy khi có
// thông báo đẩy thật tới, nên lỗi ở đây rất dễ nằm im cho tới lúc người dùng cần nó nhất.

// vitest chạy với cwd = gốc dự án nên đọc theo đường dẫn tương đối gốc là chắc chắn nhất.
const SRC = readFileSync(join(process.cwd(), 'public/push-sw.js'), 'utf8')

function runWorker() {
  const handlers = {}
  const showNotification = vi.fn(() => Promise.resolve())
  const self = {
    addEventListener: (type, fn) => {
      handlers[type] = fn
    },
    registration: { showNotification },
    location: { origin: 'https://tuvung.example' },
  }
  const clients = { matchAll: vi.fn(() => Promise.resolve([])), openWindow: vi.fn(() => Promise.resolve()) }
  // eslint-disable-next-line no-new-func
  new Function('self', 'clients', SRC)(self, clients)
  return { handlers, showNotification, clients }
}

const pushEvent = (json) => {
  const waits = []
  return {
    event: { data: json === undefined ? null : { json: () => json }, waitUntil: (p) => waits.push(p) },
    waits,
  }
}

describe('push-sw.js: nhận thông báo đẩy', () => {
  let w
  beforeEach(() => {
    w = runWorker()
  })

  it('đăng ký đúng 2 sự kiện cần thiết', () => {
    expect(Object.keys(w.handlers).toSorted()).toEqual(['notificationclick', 'push'])
  })

  it('hiện thông báo với tiêu đề và nội dung do máy chủ gửi', async () => {
    const { event, waits } = pushEvent({ title: 'Tới giờ ôn từ rồi', body: 'Bạn có 12 thẻ đến hạn.', url: '/hoc' })
    w.handlers.push(event)
    await Promise.all(waits)
    const [title, options] = w.showNotification.mock.calls[0]
    expect(title).toBe('Tới giờ ôn từ rồi')
    expect(options.body).toBe('Bạn có 12 thẻ đến hạn.')
    expect(options.data.url).toBe('/hoc')
  })

  it('nội dung rỗng hoặc không phải JSON → vẫn hiện thông báo mặc định, không im lặng', async () => {
    const a = pushEvent(undefined)
    w.handlers.push(a.event)
    const bad = {
      data: {
        json: () => {
          throw new Error('not json')
        },
      },
      waitUntil: (p) => p,
    }
    w.handlers.push(bad)
    await Promise.all(a.waits)
    expect(w.showNotification).toHaveBeenCalledTimes(2)
    for (const [title, options] of w.showNotification.mock.calls) {
      expect(title).toBeTruthy()
      expect(options.body).toBeTruthy()
    }
  })

  it('dùng cùng một tag để lời nhắc mới thay lời nhắc cũ, không chất đống', async () => {
    const { event, waits } = pushEvent({ title: 'x' })
    w.handlers.push(event)
    await Promise.all(waits)
    const [, options] = w.showNotification.mock.calls[0]
    expect(options.tag).toBe('tuvung-reminder')
    expect(options.renotify).toBe(true)
  })

  it('trên máy tính: có 2 nút bấm và không tự biến mất sau vài giây', async () => {
    const { event, waits } = pushEvent({ title: 'x' })
    w.handlers.push(event)
    await Promise.all(waits)
    const [, options] = w.showNotification.mock.calls[0]
    expect(options.requireInteraction).toBe(true)
    expect(options.actions.map((a) => a.action)).toEqual(['study', 'later'])
  })
})

describe('push-sw.js: bấm vào thông báo', () => {
  const clickEvent = (overrides = {}) => {
    const waits = []
    const close = vi.fn()
    return {
      close,
      waits,
      event: {
        notification: { close, data: { url: '/' } },
        waitUntil: (p) => waits.push(p),
        ...overrides,
      },
    }
  }

  it('không có tab nào đang mở → mở tab mới', async () => {
    const w = runWorker()
    const { event, waits } = clickEvent()
    w.handlers.notificationclick(event)
    await Promise.all(waits)
    expect(w.clients.openWindow).toHaveBeenCalledWith('/')
  })

  it('đang mở sẵn app → đưa tab đó lên, KHÔNG mở thêm tab', async () => {
    const w = runWorker()
    const client = {
      url: 'https://tuvung.example/thong-ke',
      focus: vi.fn(() => Promise.resolve()),
      navigate: vi.fn(() => Promise.resolve()),
    }
    w.clients.matchAll.mockResolvedValue([client])
    const { event, waits } = clickEvent()
    w.handlers.notificationclick(event)
    await Promise.all(waits)
    expect(client.navigate).toHaveBeenCalledWith('/')
    expect(client.focus).toHaveBeenCalled()
    expect(w.clients.openWindow).not.toHaveBeenCalled()
  })

  it('bấm "Để sau" → chỉ tắt thông báo, không mở app', async () => {
    const w = runWorker()
    const { event, close } = clickEvent({ action: 'later' })
    w.handlers.notificationclick(event)
    await Promise.resolve()
    expect(close).toHaveBeenCalled()
    expect(w.clients.matchAll).not.toHaveBeenCalled()
    expect(w.clients.openWindow).not.toHaveBeenCalled()
  })

  it('bấm "Học ngay" → mở app như bấm vào thân thông báo', async () => {
    const w = runWorker()
    const { event, waits } = clickEvent({ action: 'study' })
    w.handlers.notificationclick(event)
    await Promise.all(waits)
    expect(w.clients.openWindow).toHaveBeenCalledWith('/')
  })
})
