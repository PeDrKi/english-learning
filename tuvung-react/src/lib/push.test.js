import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  currentPushSubscription,
  disablePush,
  enablePush,
  notificationPermission,
  pushSupported,
  urlBase64ToUint8Array,
} from './push'

// Dựng sẵn một trình duyệt giả có đủ Service Worker + PushManager + Notification.
function mockBrowser({ permission = 'granted', existing = null } = {}) {
  const subscription = {
    endpoint: 'https://push.test/moi',
    unsubscribe: vi.fn(async () => true),
    toJSON: () => ({ endpoint: 'https://push.test/moi' }),
  }
  const pushManager = {
    getSubscription: vi.fn(async () => existing),
    subscribe: vi.fn(async () => subscription),
  }
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ pushManager }) } })
  vi.stubGlobal('PushManager', function PushManager() {})
  vi.stubGlobal('Notification', { permission, requestPermission: vi.fn(async () => permission) })
  return { pushManager, subscription }
}

afterEach(() => vi.unstubAllGlobals())

describe('urlBase64ToUint8Array', () => {
  it('giải mã khoá VAPID dạng base64url (có -, _ và thiếu dấu =)', () => {
    expect(Array.from(urlBase64ToUint8Array('aGVsbG8'))).toEqual([104, 101, 108, 108, 111]) // "hello"
    expect(urlBase64ToUint8Array('-_8')).toBeInstanceOf(Uint8Array)
  })
})

describe('pushSupported', () => {
  it('thiếu bất kỳ mảnh nào cũng là không hỗ trợ', () => {
    vi.stubGlobal('navigator', {})
    expect(pushSupported()).toBe(false)
    mockBrowser()
    expect(pushSupported()).toBe(true)
  })
})

describe('notificationPermission', () => {
  // Giao diện cần biết TRƯỚC khi người dùng bấm: khi đã bị chặn, requestPermission() trả 'denied'
  // ngay mà không hiện hộp thoại nào, nên nút "Bật" phải được vô hiệu kèm lời chỉ dẫn, chứ không
  // để người dùng bấm vào một cái nút chẳng làm gì.
  it('trả đúng trạng thái quyền, và "unsupported" khi trình duyệt không có Notification', () => {
    mockBrowser({ permission: 'denied' })
    expect(notificationPermission()).toBe('denied')
    mockBrowser({ permission: 'granted' })
    expect(notificationPermission()).toBe('granted')
    vi.stubGlobal('navigator', {})
    expect(notificationPermission()).toBe('unsupported')
  })
})

describe('enablePush', () => {
  it('người dùng đồng ý → đăng ký với đúng khoá VAPID và trả object gửi được lên API', async () => {
    const { pushManager } = mockBrowser()
    const sub = await enablePush('aGVsbG8')
    expect(sub).toEqual({ endpoint: 'https://push.test/moi' })
    const args = pushManager.subscribe.mock.calls[0][0]
    expect(args.userVisibleOnly).toBe(true) // bắt buộc trên Chrome
    expect(args.applicationServerKey).toBeInstanceOf(Uint8Array)
  })

  it('người dùng từ chối → trả "denied", KHÔNG đăng ký', async () => {
    const { pushManager } = mockBrowser({ permission: 'denied' })
    expect(await enablePush('aGVsbG8')).toBe('denied')
    expect(pushManager.subscribe).not.toHaveBeenCalled()
  })

  it('đã có đăng ký cũ (có thể gắn khoá VAPID cũ) → huỷ rồi đăng ký lại', async () => {
    const old = { endpoint: 'https://push.test/cu', unsubscribe: vi.fn(async () => true) }
    const { pushManager } = mockBrowser({ existing: old })
    await enablePush('aGVsbG8')
    expect(old.unsubscribe).toHaveBeenCalled()
    expect(pushManager.subscribe).toHaveBeenCalled()
  })

  it('trình duyệt không hỗ trợ → "unsupported", không hỏi quyền', async () => {
    vi.stubGlobal('navigator', {})
    expect(await enablePush('aGVsbG8')).toBe('unsupported')
  })
})

describe('disablePush', () => {
  it('huỷ đăng ký và trả endpoint để máy chủ xoá nốt', async () => {
    const old = { endpoint: 'https://push.test/cu', unsubscribe: vi.fn(async () => true) }
    mockBrowser({ existing: old })
    expect(await disablePush()).toBe('https://push.test/cu')
    expect(old.unsubscribe).toHaveBeenCalled()
  })

  it('chưa đăng ký gì thì không có việc gì để làm', async () => {
    mockBrowser()
    expect(await disablePush()).toBeNull()
    expect(await currentPushSubscription()).toBeNull()
  })
})
