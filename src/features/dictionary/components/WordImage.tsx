import { wordImageUrl } from '../../../data/wordImages.ts'

/** The picture of a concrete word, if it has one. alt="" because the meaning is always in the text next to it. */
export function WordImage({ hanzi, className = 'size-24' }: { hanzi: string; className?: string }) {
  const src = wordImageUrl(hanzi)
  return src ? <img src={src} alt="" className={className} /> : null
}
