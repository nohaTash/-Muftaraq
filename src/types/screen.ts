export type ScreenId =
  | 'APP-01' | 'APP-02' | 'APP-03' | 'APP-04' | 'APP-05' | 'APP-06' | 'APP-07' | 'APP-08'
  | 'ST-01' | 'ST-02' | 'ST-03' | 'ST-04' | 'ST-05' | 'ST-06'

export type FeatureId = `F${'0' | '1' | '2'}${number}`

export type PhaseId = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10'

export interface ScreenMeta {
  id: ScreenId
  /** Canonical primary route from Screen_Registry.csv. */
  route: string
  /** Features linked to this screen in Requirements_Traceability.csv. */
  features: FeatureId[]
  /** Proposed roadmap phase that builds this screen (see PROJECT_PROGRESS.md). */
  phase: PhaseId
}
