// A filter that lives in the games table's column header (or, on phones,
// in a row of chips above the cards): a button naming the column, which
// opens a menu of the values in that column with how many games each
// leaves. A set filter shows its value on the button, with a × beside it.
import { useState } from 'react'
import styled, { css } from 'styled-components'
import { Combobox, useCombobox } from '@mantine/core'
import { TbCheck, TbFilter, TbX } from 'react-icons/tb'
import { filterOptions } from '../helpers/gameFilters'
import { RESULT_COLORS } from './GameResult'
import {
  headerControlActiveStyles,
  headerControlStyles,
} from './listHeaderStyles'
import type {
  FilterKind,
  FilterOption,
  GameFilters,
  ResultFilter,
} from '../helpers/gameFilters'
import type { TransformedGame } from '../helpers/transformGame'

const RESULT_LABELS: Partial<Record<string, string>> = {
  win: 'Wins',
  loss: 'Losses',
  draw: 'Draws',
}
const RESULT_ORDER: Array<string> = ['win', 'loss', 'draw']

const capitalise = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1)

type MenuSpec = {
  // The column's name on the button while the filter is unset.
  header: string
  // The menu's first entry, which clears the filter.
  any: string
  label: (value: string) => string
  searchable: boolean
  // Results keep their natural order; the rest go most games first.
  order?: (options: Array<FilterOption>) => Array<FilterOption>
}

const MENUS: Record<FilterKind, MenuSpec> = {
  result: {
    header: 'Result',
    any: 'Any result',
    label: (value) => RESULT_LABELS[value] ?? value,
    searchable: false,
    order: (options) =>
      [...options].sort(
        (a, b) => RESULT_ORDER.indexOf(a.value) - RESULT_ORDER.indexOf(b.value),
      ),
  },
  opponent: {
    header: 'Opponent',
    any: 'Anyone',
    label: (value) => `vs ${value}`,
    searchable: true,
  },
  opening: {
    header: 'Opening',
    any: 'Any opening',
    label: (value) => value,
    searchable: true,
  },
  tc: {
    header: 'Time',
    any: 'Any time control',
    label: capitalise,
    searchable: false,
  },
}

export function filterLabel(kind: FilterKind, value: string) {
  return MENUS[kind].label(value)
}

// Rows the menu draws at most; searching finds the rest.
const LIMIT = 80

const Wrap = styled.span<{ $chip: boolean; $active: boolean }>`
  /* In the header: one pill holding the column name and, once set, the ×.
     The negative margin lines the name up with the cells under it. */
  ${headerControlStyles}
  ${({ $active }) => $active && headerControlActiveStyles}
  width: max-content;
  max-width: calc(100% + 0.6rem);
  margin-left: -0.6rem;
  padding: 0;
  cursor: default;

  /* On phones: a chip of its own, the × inside its border. */
  ${({ $chip, $active }) =>
    $chip &&
    css`
      && {
        flex: 1 1 calc(50% - 0.3rem);
        width: auto;
        max-width: none;
        margin: 0;
        min-height: 2.75rem;
        border-radius: 12px;
        border: 1px solid
          ${$active
            ? 'var(--brand-border)'
            : 'light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.12))'};
        background: ${$active
          ? 'light-dark(rgba(52, 163, 126, 0.08), rgba(110, 231, 183, 0.08))'
          : 'transparent'};
      }
    `}
`

const Trigger = styled.button<{ $chip: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  max-width: 100%;
  padding: 0.3rem 0.6rem;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;

  &&& span {
    color: inherit;
  }

  &:focus-visible {
    outline: none;
  }

  /* On phones: fills its chip, with room to tap. */
  ${({ $chip }) =>
    $chip &&
    css`
      flex: 1;
      align-self: stretch;
      justify-content: space-between;
      padding: 0 0.85rem;
      font-size: 0.85rem;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
    `}
`

const TriggerText = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

// A funnel, so the header reads as a filter rather than a label.
const FilterIcon = styled(TbFilter)`
  flex-shrink: 0;
`

const Clear = styled.button<{ $chip: boolean }>`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  margin: 0 0.25rem 0 -0.35rem;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: inherit;
  cursor: pointer;
  opacity: 0.75;

  &:hover {
    opacity: 1;
    background: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.08));
  }

  ${({ $chip }) =>
    $chip &&
    css`
      width: 2.5rem;
      height: 2.6rem;
      margin: 0;
    `}
`

const Dot = styled.i<{ $color: string }>`
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $color }) => $color};
`

const OptionRow = styled.span`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  width: 100%;
  font-size: 0.88rem;

  && span {
    color: inherit;
  }
`

const OptionLabel = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const OptionCount = styled.span`
  margin-left: auto;
  padding-left: 0.75rem;
  font-variant-numeric: tabular-nums;
  opacity: 0.6;
`

const Tick = styled(TbCheck)`
  flex-shrink: 0;
  color: var(--brand);
`

function resultColor(value: string | null | undefined) {
  return value ? RESULT_COLORS[value as ResultFilter] : undefined
}

function FilterMenu({
  kind,
  games,
  filters,
  username,
  onChange,
  chip = false,
}: {
  kind: FilterKind
  // Every game in scope (the day, or the year), before any filter.
  games: Array<TransformedGame>
  filters: GameFilters
  username: string
  onChange: (patch: GameFilters) => void
  // A phone chip rather than a column header.
  chip?: boolean
}) {
  const spec = MENUS[kind]
  const value = filters[kind] ?? null
  const [search, setSearch] = useState('')
  const combobox = useCombobox({
    onDropdownClose: () => {
      combobox.resetSelectedOption()
      setSearch('')
    },
    onDropdownOpen: () => {
      if (spec.searchable) combobox.focusSearchInput()
    },
  })

  // Counted only while the menu is open: a busy year has thousands of
  // games, and the table re-renders far more often than menus open.
  let options: Array<FilterOption> = []
  if (combobox.dropdownOpened) {
    options = filterOptions(games, filters, username, kind)
    if (spec.order) options = spec.order(options)
    const query = search.trim().toLowerCase()
    if (query) {
      options = options.filter((option) =>
        spec.label(option.value).toLowerCase().includes(query),
      )
    }
  }
  const shown = options.slice(0, LIMIT)
  const color = kind === 'result' ? resultColor(value) : undefined

  return (
    <Wrap $chip={chip} $active={Boolean(value)}>
      <Combobox
        store={combobox}
        onOptionSubmit={(next) => {
          onChange({ [kind]: next || undefined })
          combobox.closeDropdown()
        }}
        position="bottom-start"
        width={280}
        zIndex={300}
        styles={{
          dropdown: {
            padding: 6,
            borderRadius: 14,
            border:
              '1px solid light-dark(rgba(0, 0, 0, 0.12), rgba(110, 231, 183, 0.22))',
            background: 'light-dark(#fff, #151c1a)',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
          },
          option: { borderRadius: 8, padding: '0.5rem 0.6rem' },
          search: { marginBottom: 4 },
        }}
      >
        <Combobox.Target targetType="button">
          <Trigger
            type="button"
            $chip={chip}
            aria-label={
              value
                ? `${spec.header}: ${spec.label(value)}. Change filter`
                : `Filter by ${spec.header.toLowerCase()}`
            }
            onClick={() => combobox.toggleDropdown()}
          >
            {color && <Dot $color={color} aria-hidden />}
            <TriggerText>{value ? spec.label(value) : spec.header}</TriggerText>
            {!value && <FilterIcon size={chip ? 16 : 15} aria-hidden />}
          </Trigger>
        </Combobox.Target>

        <Combobox.Dropdown>
          {spec.searchable && (
            <Combobox.Search
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder={`Search ${spec.header.toLowerCase()}s`}
            />
          )}
          <Combobox.Options mah={320} style={{ overflowY: 'auto' }}>
            {!search && (
              <Combobox.Option value="" active={!value}>
                <OptionRow>
                  <OptionLabel>{spec.any}</OptionLabel>
                  {!value && <Tick size={15} aria-hidden />}
                </OptionRow>
              </Combobox.Option>
            )}
            {shown.length === 0 && search ? (
              <Combobox.Empty>No match</Combobox.Empty>
            ) : (
              shown.map((option) => (
                <Combobox.Option
                  key={option.value}
                  value={option.value}
                  active={option.value === value}
                >
                  <OptionRow>
                    {kind === 'result' && (
                      <Dot $color={resultColor(option.value)!} aria-hidden />
                    )}
                    <OptionLabel>{spec.label(option.value)}</OptionLabel>
                    <OptionCount>{option.count}</OptionCount>
                    {option.value === value && <Tick size={15} aria-hidden />}
                  </OptionRow>
                </Combobox.Option>
              ))
            )}
            {options.length > LIMIT && (
              <Combobox.Empty>
                {options.length - LIMIT} more: search to find them
              </Combobox.Empty>
            )}
          </Combobox.Options>
        </Combobox.Dropdown>
      </Combobox>

      {value && (
        <Clear
          type="button"
          $chip={chip}
          aria-label={`Clear the ${spec.header.toLowerCase()} filter`}
          onClick={() => onChange({ [kind]: undefined })}
        >
          <TbX size={chip ? 16 : 13} aria-hidden />
        </Clear>
      )}
    </Wrap>
  )
}

export default FilterMenu
