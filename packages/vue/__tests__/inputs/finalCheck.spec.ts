import FormKit from '../../src/FormKit'
import { plugin } from '../../src/plugin'
import { defaultConfig } from '../../src/defaultConfig'
import { mount } from '@vue/test-utils'
import { getNode } from '@formkit/core'
import { token } from '@formkit/utils'
import { describe, expect, it } from 'vitest'
const global = { global: { plugins: [[plugin, defaultConfig]] } }
const opts = [{ label: 'Empty', value: '' }, { label: 'Zero', value: 0 }]

describe('final acceptance of the three reported bugs', () => {
  it('BUG1: numeric 0 checkbox is checked AND submitted into the array', async () => {
    const id = token()
    const wrapper = mount(FormKit, {
      props: { id, type: 'checkbox', delay: 0, value: [0], options: opts.map((o) => ({ ...o })) },
      ...global,
    })
    const boxes = wrapper.findAll('input')
    expect(boxes[1].element.checked).toBe(true)
    expect(boxes[0].element.checked).toBe(false)
    expect(getNode(id)!.value).toEqual([0])
  })

  it('BUG2: empty-string select value matches only the empty-string option', () => {
    const id = token()
    const wrapper = mount(FormKit, {
      props: { id, type: 'select', value: '', placeholder: 'Pick', options: opts.map((o) => ({ ...o })) },
      ...global,
    })
    const realOptions = wrapper.findAll('option').slice(1)
    // '' is a real option here, so it is selected and numeric 0 is not.
    expect(realOptions.map((o) => o.element.selected)).toEqual([true, false])
  })

  it('BUG2: unmatched empty value shows the placeholder and no real selection', () => {
    const id = token()
    const numericOnly = [{ label: 'Zero', value: 0 }, { label: 'One', value: 1 }]
    const wrapper = mount(FormKit, {
      props: { id, type: 'select', value: '', placeholder: 'Pick', options: numericOnly },
      ...global,
    })
    const select = wrapper.find('select')
    expect(select.attributes('data-placeholder')).toBe('true')
    expect(wrapper.findAll('option').slice(1).map((o) => o.element.selected)).toEqual([
      false,
      false,
    ])
  })

  it('BUG2b: numeric 0 select value is NOT treated as empty', () => {
    const id = token()
    const wrapper = mount(FormKit, {
      props: { id, type: 'select', value: 0, placeholder: 'Pick', options: opts.map((o) => ({ ...o })) },
      ...global,
    })
    const select = wrapper.find('select')
    expect(select.attributes('data-placeholder')).toBeUndefined()
    expect(wrapper.findAll('option').slice(1).map((o) => o.element.selected)).toEqual([false, true])
  })

  it('BUG3: numeric checkbox takes effect on the first click', async () => {
    const id = token()
    const wrapper = mount(FormKit, {
      props: { id, type: 'checkbox', delay: 0, value: [], options: opts.map((o) => ({ ...o })) },
      ...global,
    })
    const boxes = wrapper.findAll('input')
    boxes[1].element.checked = true
    boxes[1].trigger('input')
    await new Promise((r) => setTimeout(r, 10))
    expect(getNode(id)!.value).toEqual([0])
    expect(boxes[1].element.checked).toBe(true)
  })

  it('GOAL2: switching back to radio picks exactly the remaining set item', async () => {
    const id = token()
    const wrapper = mount(FormKit, {
      props: { id, type: 'radio', delay: 0, value: 0, options: opts.map((o) => ({ ...o })) },
      ...global,
    })
    const radios = wrapper.findAll('input')
    radios[0].element.checked = true
    radios[0].trigger('input')
    await new Promise((r) => setTimeout(r, 10))
    expect(getNode(id)!.value).toBe('')
    radios[1].element.checked = true
    radios[1].trigger('input')
    await new Promise((r) => setTimeout(r, 10))
    expect(getNode(id)!.value).toBe(0)
    expect(radios.map((r) => r.element.checked)).toEqual([false, true])
  })

  it('GOAL3: hidden restores original type for string and number', () => {
    const a = token()
    mount(FormKit, { props: { id: a, type: 'hidden', number: true, value: '0' }, ...global })
    expect(getNode(a)!.value).toBe(0)
    expect(typeof getNode(a)!.value).toBe('number')
    const b = token()
    mount(FormKit, { props: { id: b, type: 'hidden', number: true, value: 0 }, ...global })
    expect(getNode(b)!.value).toBe(0)
    expect(typeof getNode(b)!.value).toBe('number')
  })
})
