const substitutions = {
  0:'o', 1:'i', 3:'e', 4:'a', 5:'s', 7:'t', '@':'a', '$':'s',
  'а':'a','е':'e','і':'i','о':'o','р':'p','с':'c','у':'y','х':'x','ѕ':'s',
  'α':'a','ε':'e','ι':'i','ο':'o','ρ':'p','τ':'t','υ':'u'
}

export function normalize(text) {
  return text.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Default_Ignorable_Code_Point}]/gu,'')
    .replace(/[013457@$аеіорсухѕαειορτυ]/gu,c=>substitutions[c])
    .replace(/\p{C}/gu,' ')
}

export function words(text) {
  return normalize(text).replace(/[^\p{L}\p{N}]+/gu,' ').trim()
}

export function scanForms(text) {
  const normalized=normalize(text)
  const joined=normalized.replace(/(?<=\p{L})[._·‐‑–-]+(?=\p{L})/gu,'')
  const spellings=value=>words(value).replace(/(?<!\S)(?:[a-z] ){3,}[a-z](?!\S)/gu,s=>s.replaceAll(' ',''))
  return [...new Set([words(normalized),spellings(normalized),spellings(joined)]
    .flatMap(value=>[value,value.replace(/([a-z])\1{2,}/g,'$1')]))]
}
