import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfirmProvider } from './ConfirmContext'
import { useConfirm } from './useConfirm'

function Opener({ options, onResult }) {
  const confirmDialog = useConfirm()
  return (
    <button onClick={async () => onResult(await confirmDialog('Xoá từ?', 'Không hoàn tác được.', options))}>mở</button>
  )
}

async function open(options) {
  const onResult = vi.fn()
  const user = userEvent.setup()
  render(
    <ConfirmProvider>
      <Opener options={options} onResult={onResult} />
    </ConfirmProvider>,
  )
  await user.click(screen.getByRole('button', { name: 'mở' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Xoá từ?' })
  return { user, onResult, dialog }
}

describe('ConfirmProvider', () => {
  it('hiện tiêu đề + nội dung; bấm nút đồng ý → resolve(true) và đóng hộp thoại', async () => {
    const { user, onResult } = await open({ okLabel: 'Rời trang' })
    expect(screen.getByText('Không hoàn tác được.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Rời trang' }))
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(true))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('bấm Huỷ hoặc nhấn Escape → resolve(false)', async () => {
    const first = await open()
    await first.user.click(screen.getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(first.onResult).toHaveBeenCalledWith(false))
  })

  it('Escape → resolve(false), đúng 1 lần', async () => {
    const { user, onResult } = await open()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(false))
    expect(onResult).toHaveBeenCalledTimes(1)
  })

  it('xác nhận thường: focus sẵn ở nút đồng ý → Enter là đồng ý', async () => {
    const { user, onResult } = await open()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Đồng ý' })).toHaveFocus())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(true))
  })

  it('thao tác nguy hiểm (danger): focus ở Huỷ → Enter theo thói quen KHÔNG thực hiện', async () => {
    const { user, onResult } = await open({ okLabel: 'Xoá', danger: true })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Huỷ' })).toHaveFocus())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(false))
  })
})
