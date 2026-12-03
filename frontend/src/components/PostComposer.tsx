import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { errorMessage } from '../api/client'
import { createPost } from '../api/endpoints'
import { useMe } from '../auth/AuthContext'
import { useProfile } from '../hooks/queries'
import { Avatar, ErrorBox } from './ui'

const MAX_FILE_BYTES = 10 * 1024 * 1024

export default function PostComposer() {
  const me = useMe()
  const { data: profile } = useProfile(me)
  const queryClient = useQueryClient()
  const [content, setContent] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) { setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const mutation = useMutation({
    mutationFn: () => createPost(content.trim(), file),
    onSuccess: () => {
      setContent('')
      setFile(null)
      queryClient.invalidateQueries({ queryKey: ['feed'] })
      queryClient.invalidateQueries({ queryKey: ['posts', me] })
    },
  })

  function pickFile(f: File | undefined) {
    setLocalError(null)
    if (!f) return
    if (!f.type.startsWith('image/')) return setLocalError('Only images can be attached')
    if (f.size > MAX_FILE_BYTES) return setLocalError('Image must be smaller than 10 MB')
    setFile(f)
  }

  return (
    <div className="card p-4">
      <div className="flex gap-3">
        <Avatar name={profile?.name} id={me} />
        <textarea
          className="input min-h-20 resize-y"
          placeholder="Share an idea, a win, or a question with your network..."
          value={content}
          maxLength={3000}
          onChange={e => setContent(e.target.value)}
        />
      </div>

      {preview && (
        <div className="relative mt-3 ml-13 inline-block">
          <img src={preview} alt="attachment preview" className="max-h-56 rounded-lg border border-slate-200" />
          <button
            className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            onClick={() => setFile(null)}
            aria-label="Remove image"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {(localError || mutation.isError) && (
        <div className="mt-3 ml-13"><ErrorBox message={localError ?? errorMessage(mutation.error)} /></div>
      )}

      <div className="mt-3 flex items-center justify-between pl-13">
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => { pickFile(e.target.files?.[0]); e.target.value = '' }}
        />
        <button className="btn-ghost" onClick={() => fileInput.current?.click()}>
          <ImagePlus className="h-4 w-4 text-emerald-600" /> Photo
        </button>
        <button
          className="btn-primary"
          disabled={!content.trim() || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          <Send className="h-4 w-4" /> {mutation.isPending ? 'Posting...' : 'Post'}
        </button>
      </div>
    </div>
  )
}
