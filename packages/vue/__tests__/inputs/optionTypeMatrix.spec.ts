import FormKit from '../../src/FormKit'
import { plugin } from '../../src/plugin'
import { defaultConfig } from '../../src/defaultConfig'
import { mount } from '@vue/test-utils'
import { getNode } from '@formkit/core'
import { token } from '@formkit/utils'
import { describe, expect, it } from 'vitest'

const global: Record<string, Record<string, any>> = {
  global: {
    plugins: [[plugin, defaultConfig]],
  },
}

/**
 * Two parallel option catalogs: every label/position is identical, only the
 * primitive types differ. Both include the two historically-colliding values:
 * numeric `0` and an empty string `''`.
 */
const stringOptions = [
  { label: 'Empty', value: '' },
  { label: 'Zero', value: '0' },
  { label: 'One', value: '1' },
  { label: 'Two', value: '2' },
  { label: 'Three', value: '3' },
]

const numberOptions = [
  { label: 'Empty', value: '' },
  { label: 'Zero', value: 0 },
  { label: 'One', value: 1 },
  { label: 'Two', value: 2 },
  { label: 'Three', value: 3 },
]

// Every scalar a form value could realistically hold, across both catalogs.
const scalarPool = ['', '0', '1', '2', '3', 0, 1, 2, 3, null, false, true]

// Hand calculation: an option is selected only when its value is strictly
// equal (type + value) to one of the current form values.
function handSelected(
  options: { value: unknown }[],
  current: unknown
): boolean[] {
  const values = Array.isArray(current) ? current : [current]
  return options.map((option) =>
    values.some((value) => value === option.value)
  )
}

function renderedSelected(wrapper: ReturnType<typeof mount>, selector: string) {
  return wrapper
    .findAll(selector)
    .map((el) => (el.element as HTMLInputElement | HTMLOptionElement).selected)
}

function renderedChecked(wrapper: ReturnType<typeof mount>) {
  return wrapper
    .findAll('input')
    .map((el) => (el.element as HTMLInputElement).checked)
}

describe('option type matrix — selected state matches hand calculation', () => {
  const catalogs = [
    { name: 'string', options: stringOptions, scalars: ['', '0', '1', '2', '3'] },
    { name: 'number', options: numberOptions, scalars: ['', 0, 1, 2, 3] },
  ] as const

  describe.each(['checkbox', 'radio', 'select'] as const)(
    '%s single-value selection',
    (type) => {
      it.each(catalogs)('$name catalog over every scalar', (catalog) => {
        const { options, scalars } = catalog
        for (const current of [...scalars, ...scalarPool]) {
          const id = token()
          const wrapper = mount(FormKit, {
            props: {
              id,
              type,
              delay: 0,
              // Checkboxes always normalize to an array value.
              value: type === 'checkbox' ? [current] : current,
              options: options.map((option) => ({ ...option })),
              ...(type === 'select' ? { placeholder: 'Pick one' } : {}),
            },
            ...global,
          })
          const expected = handSelected(
            options,
            type === 'checkbox' ? [current] : current
          )
          const actual =
            type === 'select'
              ? renderedSelected(wrapper, 'option')
              : renderedChecked(wrapper)
          if (type === 'select') {
            // The select renders one extra leading placeholder <option>.
            const optionStates = actual.slice(1)
            const hasMatch = options.some((option) => option.value === current)
            if (hasMatch) {
              // An actual match must select exactly that option — this is
              // where 0 vs '' used to be conflated.
              expect(optionStates).toEqual(expected)
            } else {
              // No matching option: the browser may still settle on a single
              // fallback, but it must never look like a strict value match.
              expect(optionStates.filter(Boolean).length).toBeLessThanOrEqual(1)
              expect(expected.every((selected) => !selected)).toBe(true)
            }
          } else {
            expect(actual).toEqual(expected)
          }
          wrapper.unmount()
        }
      })
    }
  )

  describe.each(['checkbox', 'select'] as const)(
    '%s multi-value selection',
    (type) => {
      it.each(catalogs)('$name catalog over value subsets', (catalog) => {
        const { options, scalars } = catalog
        // Every non-empty subset of the catalog, plus cross-type contamination.
        const subsets: unknown[][] = [[]]
        for (const scalar of scalars) {
          subsets.push([scalar])
          for (const other of scalarPool) subsets.push([scalar, other])
        }
        for (const current of subsets) {
          const id = token()
          const wrapper = mount(FormKit, {
            props: {
              id,
              type,
              delay: 0,
              value: [...current],
              options: options.map((option) => ({ ...option })),
              ...(type === 'select' ? { multiple: '' } : {}),
            },
            ...global,
          })
          const expected = handSelected(options, current)
          const actual =
            type === 'select'
              ? renderedSelected(wrapper, 'option')
              : renderedChecked(wrapper)
          expect(actual).toEqual(expected)
          // The node must keep the exact values handed to it (0 never dropped).
          expect(getNode(id)!.value).toEqual(current)
          wrapper.unmount()
        }
      })
    }
  )
})

describe('numeric 0 and empty string stay distinguishable', () => {
  it.each(['checkbox', 'radio', 'select'] as const)(
    '%s marks 0 but not the empty-string option',
    (type) => {
      const id = token()
      const wrapper = mount(FormKit, {
        props: {
          id,
          type,
          delay: 0,
          value: type === 'checkbox' ? [0] : 0,
          options: numberOptions.map((option) => ({ ...option })),
          ...(type === 'select' ? { placeholder: 'Pick one' } : {}),
        },
        ...global,
      })
      const states =
        type === 'select'
          ? renderedSelected(wrapper, 'option').slice(1)
          : renderedChecked(wrapper)
      expect(states).toEqual([false, true, false, false, false])
      wrapper.unmount()
    }
  )

  it.each(['checkbox', 'radio', 'select'] as const)(
    '%s marks the empty-string option but not numeric 0',
    (type) => {
      const id = token()
      const wrapper = mount(FormKit, {
        props: {
          id,
          type,
          delay: 0,
          value: type === 'checkbox' ? [''] : '',
          options: numberOptions.map((option) => ({ ...option })),
          ...(type === 'select' ? { placeholder: 'Pick one' } : {}),
        },
        ...global,
      })
      const states =
        type === 'select'
          ? renderedSelected(wrapper, 'option').slice(1)
          : renderedChecked(wrapper)
      expect(states).toEqual([true, false, false, false, false])
      if (type === 'select') {
        expect(
          wrapper.find('select').attributes('data-placeholder')
        ).toBeUndefined()
      }
      wrapper.unmount()
    }
  )
})

describe('toggling writes the original typed value in one interaction', () => {
  it.each([
    ['string', stringOptions],
    ['number', numberOptions],
  ] as const)(
    '%s catalog: checkbox toggles every option once in and once out',
    async (_name, options) => {
      const id = token()
      const wrapper = mount(FormKit, {
        props: {
          id,
          type: 'checkbox',
          delay: 0,
          value: [],
          options: options.map((option) => ({ ...option })),
        },
        ...global,
      })
      const boxes = wrapper.findAll('input')
      for (let index = 0; index < boxes.length; index++) {
        const box = boxes[index]
        box.element.checked = true
        box.trigger('input')
        await new Promise((r) => setTimeout(r, 5))
        const nodeValue = getNode(id)!.value as unknown[]
        expect(nodeValue).toContainEqual(options[index].value)
        expect(renderedChecked(wrapper)[index]).toBe(true)
      }
      for (let index = 0; index < boxes.length; index++) {
        const box = boxes[index]
        box.element.checked = false
        box.trigger('input')
        await new Promise((r) => setTimeout(r, 5))
        const nodeValue = getNode(id)!.value as unknown[]
        expect(nodeValue).not.toContainEqual(options[index].value)
        expect(renderedChecked(wrapper)[index]).toBe(false)
      }
      expect(getNode(id)!.value).toEqual([])
      wrapper.unmount()
    }
  )

  it('radio switching lands on exactly the option left in the value set', async () => {
    for (const options of [stringOptions, numberOptions]) {
      const id = token()
      const wrapper = mount(FormKit, {
        props: {
          id,
          type: 'radio',
          delay: 0,
          value: options[1].value,
          options: options.map((option) => ({ ...option })),
        },
        ...global,
      })
      for (let index = 0; index < options.length; index++) {
        const radios = wrapper.findAll('input')
        radios[index].element.checked = true
        radios[index].trigger('input')
        await new Promise((r) => setTimeout(r, 5))
        expect(getNode(id)!.value).toEqual(options[index].value)
        expect(renderedChecked(wrapper)).toEqual(
          options.map((_, i) => i === index)
        )
      }
      wrapper.unmount()
    }
  })

  it('select change events restore the original typed value', async () => {
    for (const options of [stringOptions, numberOptions]) {
      const id = token()
      const wrapper = mount(FormKit, {
        props: {
          id,
          type: 'select',
          delay: 0,
          value: '',
          placeholder: 'Pick one',
          options: options.map((option) => ({ ...option })),
        },
        ...global,
      })
      const select = wrapper.find('select')
      for (const option of getNode(id)!.props.options as any[]) {
        if (option.attrs?.['data-is-placeholder']) continue
        select.setValue(option.value)
        select.trigger('input')
        await new Promise((r) => setTimeout(r, 5))
        const original = '__original' in option ? option.__original : option.value
        expect(getNode(id)!.value).toEqual(original)
        expect(typeof getNode(id)!.value).toBe(typeof original)
      }
      wrapper.unmount()
    }
  })
})

describe('hidden inputs restore original primitive types', () => {
  it.each([
    ['string zero', '0', 'number', 0],
    ['numeric zero', 0, 'number', 0],
    ['string one', '1', true, 1],
    ['numeric one', 1, true, 1],
    ['float string', '123.123', true, 123.123],
    ['integer string', '42', 'integer', 42],
  ] as const)('%s', (_label, initial, number, expected) => {
    const id = token()
    mount(FormKit, {
      props: { id, type: 'hidden', number, value: initial },
      ...global,
    })
    const nodeValue = getNode(id)!.value
    expect(nodeValue).toBe(expected)
    expect(typeof nodeValue).toBe('number')
  })

  it('coerces unparseable hidden strings to undefined (strict cast behavior)', () => {
    const id = token()
    mount(FormKit, {
      props: { id, type: 'hidden', number: true, value: 'abc' },
      ...global,
    })
    expect(getNode(id)!.value).toBeUndefined()
  })
})
