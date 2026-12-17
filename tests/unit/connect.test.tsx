import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/routes/router'
import { usePreferences } from '@/stores/preferencesStore'
import { readDirectory, keyFor, matches } from '@/features/studio/connect/directory'
import { studioProjectRepository } from '@/services/repositories/studioProjectRepository'
import { generate,rank } from '@/features/studio/intelligence/model'

const demo='WS-DEMO'
function openRoute(page:string) {
  const router=createMemoryRouter(routes,{initialEntries:['/studio/WS-DEMO/'+page]})
  return render(<RouterProvider router={router}/>)
}
beforeEach(()=>{
  localStorage.removeItem(keyFor(demo))
  usePreferences.setState({locale:'en'})
  if(!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal=function(){this.open=true}
    HTMLDialogElement.prototype.close=function(){this.open=false}
  }
})
it('isolates fictional profiles and combines all filters',()=>{
  const people=readDirectory(demo).profiles
  expect(people).toHaveLength(12)
  expect(people.every(p=>p.fictional)).toBe(true)
  expect(new Set(people.map(p=>p.expertise)).size).toBe(7)
  expect(readDirectory('WS-001').profiles).toHaveLength(0)
  expect(people.filter(p=>matches(p,'قلق','0','2','10','0'))).toHaveLength(1)
  expect(people.filter(p=>matches(p,'قلق','0','2','15','0'))).toHaveLength(0)
})
it('opens the Arabic directory from the preview URL',async()=>{
  openRoute('connect?lang=ar')
  expect(await screen.findByText('لينا صبري')).toBeInTheDocument()
})
it('passes the opportunity topic, links a project, shortlists and manages a simulated invitation',async()=>{
  const row=rank(generate())[0]
  const project=await studioProjectRepository.create(demo,{title:'Guest episode',description:'',priority:'normal',dueDate:null,opportunityId:row.idea.id})
  const page=openRoute('opportunities')
  fireEvent.click(await screen.findByText('Find guests'))
  expect(await screen.findByLabelText('Topic')).toHaveValue(String(row.gap.topic))
  await waitFor(()=>expect(screen.getAllByText('View profile').length).toBeGreaterThan(0))
  fireEvent.click(screen.getAllByText('View profile')[0])
  const dialog=within(await screen.findByRole('dialog'))
  fireEvent.click(dialog.getByText('Add to shortlist'))
  const select=await dialog.findByLabelText('Select an episode')
  fireEvent.change(select,{target:{value:project.id}})
  fireEvent.click(dialog.getByText('Link guest to episode'))
  fireEvent.click(dialog.getByText('Simulate invitation'))
  expect(readDirectory(demo).links[0].project).toBe(project.id)
  expect(readDirectory(demo).shortlist).toHaveLength(1)
  expect(readDirectory(demo).invitations).toHaveLength(1)
  page.unmount()
  openRoute('connect?tab=invitations')
  fireEvent.click(await screen.findByText('Simulate acceptance'))
  expect(readDirectory(demo).invitations[0].status).toBe(1)
})
it('saves an opt-in profile and edits it',async()=>{
  openRoute('connect')
  fireEvent.click(await screen.findByText('Register voluntarily'))
  const dialog=within(await screen.findByRole('dialog'))
  for(const name of ['Full name','Professional title','Qualifications','Discussion topics','Languages','Years of experience']) {
    fireEvent.change(dialog.getByLabelText(name),{target:{value:name==='Years of experience'?'8':'Sample'}})
  }
  fireEvent.click(dialog.getByLabelText('Sports'))
  fireEvent.click(dialog.getByLabelText(/voluntarily agree/))
  fireEvent.click(dialog.getByText('Save profile'))
  fireEvent.click(await screen.findByText('Edit profile'))
  fireEvent.change(screen.getByLabelText('Full name'),{target:{value:'Updated'}})
  fireEvent.click(screen.getByLabelText(/voluntarily agree/))
  fireEvent.click(screen.getByText('Save profile'))
  expect(readDirectory(demo).profiles[0].name.en).toBe('Updated')
  expect(readDirectory(demo).profiles).toHaveLength(13)
})