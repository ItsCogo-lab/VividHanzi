import type { CustomSet } from '../customSets/types.ts'
import { formatPinyin, getMeanings } from '../dictionary/dictionary.ts'
import type { DictionaryStore } from '../dictionary/dictionaryStore.ts'
import { getStudyItem, type StudyItemId } from '../dictionary/studyItem.ts'
import type { ProgressData } from '../progress/types.ts'
import { shortenMeaning, type DescribeItem } from './exportData.ts'

/**
 * Loads the dictionary entries of every item the summary mentions (including
 * items outside HSK 1-4, from custom sets) and returns the function that
 * describes them. Offline, what isn't loaded is shown by its hanzi alone.
 */
export async function loadItemDescriber(
  store: DictionaryStore,
  progress: ProgressData,
  customSets: readonly CustomSet[],
): Promise<DescribeItem> {
  const itemIds = [
    ...Object.keys(progress.items),
    ...Object.keys(progress.writing),
    ...Object.keys(progress.excluded),
    ...customSets.flatMap((set) => set.itemIds),
  ] as StudyItemId[]
  await store.loadItems([...new Set(itemIds)]).catch(() => undefined)
  const dictionary = store.getSnapshot()
  return (itemId) => {
    const item = getStudyItem(dictionary, itemId)
    return (
      item && {
        hanzi: item.entry.hanzi,
        pinyin: formatPinyin(item.entry),
        meaning: shortenMeaning(getMeanings(item.entry.meanings)),
      }
    )
  }
}
