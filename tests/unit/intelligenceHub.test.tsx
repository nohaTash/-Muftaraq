import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/routes/router'
import { usePreferences } from '@/stores/preferencesStore'
import { studioProjectRepository as repo } from '@/services/repositories/studioProjectRepository'
import { generate, rank, summarize, loadDemo } from '@/features/studio/intelligence/model'

const demo = 'WS-DEMO'
const data = generate()
const rows = rank(data)

it('reproduces the linked snapshot, ranking and filtered listening events', () => {
  expect(() => loadDemo('WS-001')).toThrow()
  expect(loadDemo(demo)).toEqual(loadDemo(demo))
  expect([data.programs,data.episodes,data.sessions,data.gaps,data.opportunities,data.archive].map(x=>x.length)).toEqual([3,12,1200,8,8,8])
  expect(new Set(data.sessions.map(s=>s.id)).size).toBe(1200)
  expect(rows.every((r,i)=>r.demand>r.coverage && r.source.episodeId===r.episode.id && r.program.id===r.episode.programId && (!i || rows[i-1].score>=r.score))).toBe(true)
  const all = summarize(data,'2026-11-01','2026-11-28',-1)
  expect(all.count).toBe(1200)
  expect(all.retention[0]).toBe(100)
  expect(all.retention[4]).toBeLessThan(100)
  const filtered = summarize(data,'2026-11-10','2026-11-17',2)
  expect(filtered.count).toBe(data.sessions.filter(s=>s.date>='2026-11-10' && s.date<='2026-11-17' && ['episode-4','episode-5'].includes(s.episodeId)).length)
})

it('opens both views, filters, searches and creates a linked project', async () => {
  usePreferences.setState({locale:'en'})
  const router = createMemoryRouter(routes,{initialEntries:['/studio/WS-DEMO/analytics']})
  render(<RouterProvider router={router}/>)
  expect(await screen.findByText('1200')).toBeInTheDocument()
  // One published episode, compared with the average episode.
  const marathon = data.episodes[0]
  fireEvent.click(screen.getAllByRole('button',{name:new RegExp(marathon.title.en)})[0])
  expect(await screen.findByRole('heading',{level:2,name:marathon.title.en})).toBeInTheDocument()
  expect(screen.queryByText('1200')).toBeNull()
  expect(screen.getAllByText(/Your average episode/).length).toBe(5)
  fireEvent.click(screen.getByRole('button',{name:'Show all episodes'}))
  expect(await screen.findByText('1200')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('link',{name:'Your next episode ideas'}))
  // One card holds the gap, the archive material and the next steps of the top idea.
  expect(await screen.findByText('Why we suggest this episode')).toBeInTheDocument()
  expect(screen.getByRole('heading',{level:2,name:rows[0].idea.title.en})).toBeInTheDocument()
  const create = await screen.findByRole('button',{name:'Create episode project'})
  await waitFor(()=>expect(create).toBeEnabled())
  fireEvent.click(create)
  expect(await screen.findByText(/Linked project/)).toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'2002'}})
  const match = rows.find(r=>r.source.year===2002)!
  expect(screen.getByRole('heading',{level:2,name:match.idea.title.en})).toBeInTheDocument()
  expect(screen.getAllByRole('link',{name:/\/100/})).toHaveLength(1)
  expect(await repo.list('WS-001')).toEqual([])
})

it('old gap links open the matching idea', async () => {
  usePreferences.setState({locale:'en'})
  const router = createMemoryRouter(routes,{initialEntries:['/studio/WS-DEMO/analytics?tab=gaps&gap='+rows[5].gap.id]})
  render(<RouterProvider router={router}/>)
  expect(await screen.findByRole('heading',{level:2,name:rows[5].idea.title.en})).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/studio/WS-DEMO/opportunities')
})

it('the archive lists every recording on its own page, linked to its idea', async () => {
  usePreferences.setState({locale:'en'})
  const router = createMemoryRouter(routes,{initialEntries:['/studio/WS-DEMO/archive?record='+rows[3].source.id]})
  render(<RouterProvider router={router}/>)
  expect(await screen.findByRole('heading',{level:1,name:'Archive'})).toBeInTheDocument()
  expect(screen.getAllByRole('heading',{level:2})).toHaveLength(8)
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:String(rows[3].source.year)}})
  expect(screen.getAllByRole('heading',{level:2})).toHaveLength(1)
  fireEvent.click(screen.getByRole('link',{name:new RegExp(rows[3].idea.title.en.replace(/[?]/g,'\\?'))}))
  expect(await screen.findByRole('heading',{level:2,name:rows[3].idea.title.en})).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/studio/WS-DEMO/opportunities')
})

it('prevents duplicate and cross-workspace links, preserving edits', async ()=>{
  const input = {opportunityId:rows[1].idea.id,title:'Demo',description:'',priority:'normal' as const,dueDate:null}
  await expect(repo.create('WS-001',input)).rejects.toThrow()
  const [a,b] = await Promise.all([repo.create(demo,input),repo.create(demo,input)])
  expect(a.id).toBe(b.id)
  expect((await repo.update(demo,a.id,{title:'Edited'})).opportunityId).toBe(input.opportunityId)
})