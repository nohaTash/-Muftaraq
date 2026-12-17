/**
 * Arabic text normalisation for retrieval — mirrors `normalize()` in
 * scripts/knowledge/build_index.py so queries match the offline index.
 */
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g
const NON_WORD = /[^ء-ي0-9a-zA-Z\s]/g

export function normalizeArabic(text: string) {
  return text
    .replace(DIACRITICS, '')
    .replace(/ـ/g, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(NON_WORD, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const STOP = new Set(
  `في من على الى عن مع ان او ثم لا لم لن ما ماذا متى هل كل كان كانت يكون تكون هو هي هم انا احنا نحن انت هذا هذه ذلك تلك هنا هناك
اللي الذي التي الذين ده دي دا دول كده يعني بقي برضه طيب ايه ليه ازاي فين عشان علشان لان لكن بس كمان ايضا جدا حاجه حاجات حد ممكن
لازم بعد قبل عند لما لو حتي مش مثلا مثل زي اول ثاني فيها فيه منها منه عليها عليه لها له لهم بها به بين كيف لماذا اين ما هو هي
the a an of to in on for and or is are what how why which who with about`
    .split(/\s+/)
    .map(normalizeArabic),
)

/** Content-bearing tokens, with article prefixes stripped (وال/بال/فال/لل/ال) so "والمصادر" matches "مصادر". */
export function tokens(text: string): string[] {
  const out: string[] = []
  for (const raw of normalizeArabic(text).split(' ')) {
    if (raw.length < 2 || STOP.has(raw)) continue
    let w = raw
    for (const prefix of ['وال', 'بال', 'فال', 'لل', 'ال']) {
      if (w.startsWith(prefix) && w.length - prefix.length >= 3) {
        w = w.slice(prefix.length)
        break
      }
    }
    if (!STOP.has(w)) out.push(w)
  }
  return out
}
