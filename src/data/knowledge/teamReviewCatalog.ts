import { seedContents as original, seedCategories, seedPrograms, validateCatalog as validate } from '../seed/catalog'
import { projectTeamReviewCatalog } from './projectTeamReviewCatalog'

export { seedCategories, seedPrograms }
export const seedContents = projectTeamReviewCatalog(original)
export const validateCatalog = (contents = seedContents, programs = seedPrograms, categories = seedCategories) =>
  validate(contents, programs, categories)
