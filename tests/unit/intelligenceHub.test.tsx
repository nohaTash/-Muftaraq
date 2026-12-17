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

it('opens all four tabs, filters, searches and creates a linked project', async () => {
  usePreferences.setState({locale:'en'})
  const router = createMemoryRouter(routes,{initialEntries:['/studio/WS-DEMO/analytics']})
  render(<RouterProvider router={router}/>)
  expect(await screen.findByText('1200')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Topic'),{target:{value:'2'}})
  expect(screen.queryByText('1200')).toBeNull()
  fireEvent.click(screen.getByRole('link',{name:'Knowledge Gaps'}))
  expect(await screen.findByText('Evidence')).toBeInTheDocument()
  fireEvent.click(screen.getByText(rows[0].idea.title.en))
  const create = await screen.findByRole('button',{name:'Create episode project'})
  await waitFor(()=>expect(create).toBeEnabled())
  fireEvent.click(create)
  expect(await screen.findByText(/Linked project/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('link',{name:'Archive Insights'}))
  fireEvent.change(await screen.findByRole('searchbox'),{target:{value:'2002'}})
  expect(screen.getByText(/Historical timeline · 1/)).toBeInTheDocument()
  expect(await repo.list('WS-001')).toEqual([])
})

it('prevents duplicate and cross-workspace links, preserving edits', async ()=>{
  const input = {opportunityId:rows[1].idea.id,title:'Demo',description:'',priority:'normal' as const,dueDate:null}
  await expect(repo.create('WS-001',input)).rejects.toThrow()
  const [a,b] = await Promise.all([repo.create(demo,input),repo.create(demo,input)])
  expect(a.id).toBe(b.id)
  expect((await repo.update(demo,a.id,{title:'Edited'})).opportunityId).toBe(input.opportunityId)
})