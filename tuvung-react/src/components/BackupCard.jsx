import { useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Download, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useCollocations } from '../contexts/useCollocations'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { exportAsJSON, exportAsCSV, parseImportBundle } from '../lib/importExport'

const CODE = 'break-all rounded border bg-muted px-1 font-mono text-foreground'

export default function BackupCard() {
  const { t } = useTranslation()
  const { decks, words, importWords } = useData()
  const { collocations, importCollocations } = useCollocations()
  const toast = useToast()
  const fileInputRef = useRef(null)
  const [importing, setImporting] = useState(false)

  function handleExportJSON() {
    if (words.length === 0 && collocations.length === 0) {
      toast(t('backup:toast.nothingToExport'), 'error')
      return
    }
    exportAsJSON(decks, words, collocations)
    toast(t('backup:toast.exportedJson'), 'success')
  }
  function handleExportCSV() {
    if (words.length === 0) {
      toast(t('backup:toast.nothingToExport'), 'error')
      return
    }
    exportAsCSV(decks, words)
    toast(t('backup:toast.exportedCsv'), 'success')
  }

  function handlePickFile() {
    fileInputRef.current?.click()
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // cho phép chọn lại cùng 1 file lần sau
    if (!file) return
    setImporting(true)
    try {
      const { words: rows, collocations: collocationRows, collocationsSkipped = 0 } = await parseImportBundle(file)
      if (rows.length === 0 && collocationRows.length === 0 && collocationsSkipped === 0) {
        toast(t('backup:toast.emptyFile'), 'error')
        return
      }
      // Từ vựng trước: phần nhập từ tạo các chủ đề còn thiếu, collocation dùng lại các chủ đề đó.
      const result = rows.length > 0 ? await importWords(rows) : null
      if (collocationRows.length > 0 || collocationsSkipped > 0) {
        const deckIdByName =
          result?.deckIdByName ??
          new Map(decks.filter((d) => !d.followed).map((d) => [d.name.trim().toLowerCase(), d.id]))
        const c =
          collocationRows.length > 0
            ? await importCollocations(collocationRows, deckIdByName)
            : { imported: 0, skipped: 0 }
        c.skipped += collocationsSkipped
        const key = c.skipped > 0 ? 'importedCollocationsWithSkipped' : 'importedCollocations'
        toast(t(`backup:toast.${key}`, c), c.imported > 0 ? 'success' : 'error')
      }
      if (!result) return
      // Mỗi tổ hợp (có/không tạo chủ đề, có/không bỏ qua dòng) là 1 câu hoàn chỉnh trong file dịch.
      const hasDecks = result.decksCreated > 0
      const hasSkipped = result.skipped > 0
      const counts = { imported: result.imported, decks: result.decksCreated, skipped: result.skipped }
      let message
      if (hasDecks && hasSkipped) message = t('backup:toast.importedWithDecksAndSkipped', counts)
      else if (hasDecks) message = t('backup:toast.importedWithDecks', counts)
      else if (hasSkipped) message = t('backup:toast.importedWithSkipped', counts)
      else message = t('backup:toast.imported', counts)
      toast(message, result.imported > 0 ? 'success' : 'error')
    } catch (err) {
      // parseImportFile đã ném lỗi kèm thông báo theo ngôn ngữ đang dùng.
      toast(err.message || t('backup:errors.unreadable'), 'error')
    } finally {
      setImporting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('backup:title')}</CardTitle>
        <CardDescription>{t('backup:description')}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Button variant="outline" onClick={handleExportJSON}>
          <Download aria-hidden="true" />
          {t('backup:actions.exportJson')}
        </Button>
        <Button variant="outline" onClick={handleExportCSV}>
          <Download aria-hidden="true" />
          {t('backup:actions.exportCsv')}
        </Button>
        <Button onClick={handlePickFile} loading={importing}>
          {importing ? (
            t('backup:actions.importing')
          ) : (
            <>
              <Upload aria-hidden="true" />
              {t('backup:actions.import')}
            </>
          )}
        </Button>
        <input ref={fileInputRef} type="file" accept=".json,.csv" className="hidden" onChange={handleFileChange} />
      </CardFooter>
      <p className="text-xs leading-relaxed text-muted-foreground">
        <Trans i18nKey="backup:csvHint" components={{ code: <code className={CODE} /> }} />
      </p>
    </Card>
  )
}
