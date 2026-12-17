import { seedContents as publishedContents } from '../../src/data/seed/catalog'
import { episodeDraft } from './episodeDraft'
import { projectReviewEpisode } from './projectReviewEpisode'

export { seedCategories, seedPrograms } from '../../src/data/seed/catalog'

export const seedContents = publishedContents.map((content) => content.id === episodeDraft.contentId
  ? projectReviewEpisode(content, episodeDraft) ?? content
  : content)
