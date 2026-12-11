import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettings } from '../contexts/useSettings'
import { useToast } from '../contexts/useToast'
import * as reviewLogApi from '../api/reviewLogApi'
import { apiErrorMessage } from '../lib/apiErrors'
import { downloadFile } from '../lib/importExport'
import { reviewsToCsv } from '../lib/reviewSignals'

const dateStamp = () => new Date().toISOString().slice(0, 10)

/**
 * Mục "Lịch ôn thông minh" trong Cài đặt: bật/tắt dùng lịch sử ôn (đã ẩn danh), nói rõ dữ liệu nào
 * được / không được dùng, và tải lịch sử ôn của chính mình. Bật/tắt lưu NGAY, không chờ nút Lưu.
 */
export default function SmartScheduleSettings({ onLearnMore }) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const toast = useToast()
  const [busy, setBusy] = useState(null) // null | 'json' | 'csv'
  const enabled = settings.personalizationEnabled !== false

  function toggle(next) {
    updateSettings({ personalizationEnabled: next })
    toast(t(next ? 'smart:settings.saved_on' : 'smart:settings.saved_off'), 'success')
  }

  async function download(format) {
    if (busy) return
    setBusy(format)
    try {
      const { data, error } = await reviewLogApi.exportReviewLog()
      if (error) {
        toast(t('smart:settings.downloadFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      const reviews = data?.reviews || []
      if (reviews.length === 0) {
        toast(t('smart:settings.downloadEmpty'), 'info')
        return
      }
      if (format === 'csv') {
        // BOM để Excel hiện đúng tiếng Việt.
        downloadFile(`lich-su-on-${dateStamp()}.csv`, '﻿' + reviewsToCsv(reviews), 'text/csv;charset=utf-8')
      } else {
        downloadFile(`lich-su-on-${dateStamp()}.json`, JSON.stringify(data, null, 2), 'application/json')
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="grid gap-2 rounded-lg border p-3 text-[13px]" aria-labelledby="smart-settings-title">
      <h3 id="smart-settings-title" className="text-sm font-semibold">
        {t('smart:settings.title')}
      </h3>
      <label className="flex items-start gap-2 leading-snug">
        <input
          type="checkbox"
          className="mt-0.5 size-4 shrink-0"
          checked={enabled}
          onChange={(e) => toggle(e.target.checked)}
        />
        <span>{t('smart:settings.toggle')}</span>
      </label>
      <p className="text-muted-foreground">{enabled ? t('smart:settings.on') : t('smart:settings.off')}</p>
      <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
        <li>{t('smart:settings.used')}</li>
        <li>{t('smart:settings.notUsed')}</li>
      </ul>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="font-medium">{t('smart:settings.download')}:</span>
        <Button type="button" size="sm" variant="outline" loading={busy === 'json'} onClick={() => download('json')}>
          <Download aria-hidden="true" />
          {t('smart:settings.downloadJson')}
        </Button>
        <Button type="button" size="sm" variant="outline" loading={busy === 'csv'} onClick={() => download('csv')}>
          <Download aria-hidden="true" />
          {t('smart:settings.downloadCsv')}
        </Button>
      </div>
      {onLearnMore && (
        <button type="button" className="justify-self-start text-primary underline" onClick={onLearnMore}>
          {t('smart:settings.learnMore')}
        </button>
      )}
    </section>
  )
}
