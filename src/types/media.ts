/// <reference types="vite/client" />
import type { BranchGraph } from './branching'

/** Text in both languages — used for seed/content data (UI copy lives in src/locales). */
export interface Bilingual {
  ar: string
  en: string
}

/** Spec APP-02: eight content types. */
export type ContentType =
  | 'traditional'
  | 'interactive'
  | 'clip'
  | 'journey'
  | 'branching-story'
  | 'archive'
  | 'repurposed'
  | 'text'

export interface Category {
  id: string
  title: Bilingual
}

export interface Program {
  id: string
  /** Owning workspace (spec ch.10: workspace ownership). */
  workspaceId: string
  title: Bilingual
  categoryIds: string[]
  /** Decorative cover tone, one of the brand colours. */
  tone: 'blue' | 'violet' | 'rose'
  origin: 'fictional' | 'real'
}

/**
 * Rights record for third-party media (spec SM-16: rights per action, source shown).
 * Creative Commons BY/BY-SA require: title, author, source, licence link, and changes made.
 */
export interface MediaLicense {
  name: string
  url: string
  author: Bilingual
  sourceTitle: string
  sourceUrl: string
  /** What we changed (BY-SA: "indicate if changes were made"). */
  changes: Bilingual
}

/** MediaAsset (simplified). Every playable asset carries its licence. */
export interface MediaAsset {
  id: string
  url: string
  kind: 'licensed'
  durationMs: number
  license: MediaLicense
  /** Present when `url` is a video (its picture is shown in the player; audio plays everywhere else). */
  video?: { width: number; height: number }
  /** 'unconfirmed' = real third-party media used for local testing only — not cleared for publication. */
  rights?: 'cleared' | 'unconfirmed'
  available?: boolean
}

export interface MediaIdentity {
  contentId: string
  versionId: string
  mediaId: string
}

/** Local assets and future hosted assets share the same URL contract. */
export function mediaSourceUrl(media: MediaAsset) {
  if (media.available === false) return undefined
  if (media.url.startsWith('/') && !media.url.startsWith('//') && !media.url.includes('\\')) return media.url
  try {
    const source = new URL(media.url)
    if (source.protocol === 'https:' && !source.username && !source.password) return source.href
  } catch {
    return undefined
  }
}

export interface ContentSegment {
  id: string
  contentId: string
  index: number
  startMs: number
  endMs: number
  title: Bilingual
}

export interface Content {
  id: string
  /** ContentVersion this record describes (versions are immutable once published). */
  versionId: string
  programId: string
  type: ContentType
  title: Bilingual
  description: Bilingual
  /** Optional verified source metadata. Language is a BCP 47 tag. */
  language?: string
  originalPublishedAt?: string
  creator?: Bilingual
  speaker?: Bilingual
  subject?: Bilingual
  overview?: { text: Bilingual; origin: 'editorial' | 'ai' }
  text?: Bilingual
  /** Verified platform publication time, separate from the original source date. */
  platformPublishedAt?: string
  /** An existing audio asset may be retained in metadata after its playback is restricted. */
  playbackRestricted?: boolean
  /** null = no authorized audio yet → cannot play. */
  audio: MediaAsset | null
  /** Optional additional assets authored and licensed for this immutable version. */
  mediaAssets?: readonly MediaAsset[]
  segments: ContentSegment[]
  branchGraph?: BranchGraph
  /** Authored "go deeper" links: while this range plays, suggest a deeper episode on that point. */
  deepDives?: DeepDive[]
  /**
   * 'fictional' = demo record from spec ch.17 (no audio).
   * 'real' = genuine third-party recording used under its licence — never presented as ours.
   */
  origin: 'fictional' | 'real'
}

export interface DeepDive {
  id: string
  /** Range of this episode where the suggestion applies (ms). */
  startMs: number
  endMs: number
  /** The point discussed, in a few words. */
  topic: Bilingual
  /** Why the other episode goes deeper. */
  reason: Bilingual
  targetContentId: string
  targetVersionId?: string
  targetStartMs: number
  /** Editorial context may be the next chapter even when the anchor precedes it. */
  contextSegmentId?: string
  /** A permitted Explore link whose interactive policy is still pending. */
  interactive?: false
}

export function canPlayContent(content: Content | undefined): content is Content & { audio: MediaAsset } {
  return Boolean(content?.audio && !content.playbackRestricted && mediaSourceUrl(content.audio) &&
    (content.audio.rights !== 'unconfirmed' || import.meta.env.MODE === 'local-media-review' && import.meta.env.DEV))
}
