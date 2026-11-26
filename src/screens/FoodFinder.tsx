import { Fragment, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import ui from '@/components/ui.module.css';
import type { Item } from '@/types';
import { displayLabel, STORAGE_ORDER } from '@/utils/foodPresentation';
import { finderView } from './foodFinderModel';
import type { FinderDivision, FinderKind } from './foodFinderModel';
import forms from './forms.module.css';

const KINDS: { value: FinderKind; label: string }[] = [
  { value: 'food', label: 'Alimentos' },
  { value: 'tool', label: 'Utensilios' },
  { value: 'supply', label: 'Insumos' },
];
const DIVISION_KEY = 'volkos-food:finder-division';
const storage = { order: STORAGE_ORDER, label: displayLabel };

function readDivision(): FinderDivision {
  try { return localStorage.getItem(DIVISION_KEY) === 'storage' ? 'storage' : 'family'; } catch { return 'family'; }
}

type FoodFinderProps = {
  items: Item[];
  selectedIds: ReadonlySet<string>;
  onPick: (item: Item) => void;
  // What the search box is called for a screen reader.
  label: string;
  // «Alimentos | Utensilios | Insumos»; without it, only foods.
  kinds?: boolean;
  // «+ Nuevo», with what was typed: a food the kitchen does not have yet.
  onNew?: (name: string, kind: FinderKind) => void;
  // Above the search, such as the foods kept at hand.
  children?: ReactNode;
};

// Finding what a recipe takes, or what else went into the pot: the foods by tray or by place, as on the mesa, one at a
// time with the pills, or all with their titles (Ángela, 25/11).
export function FoodFinder({ items, selectedIds, onPick, label, kinds = false, onNew, children }: FoodFinderProps) {
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<FinderKind>('food');
  const [division, setDivision] = useState<FinderDivision>(readDivision);
  const [group, setGroup] = useState<string | null>(null);
  const tiles = useRef<HTMLDivElement>(null);
  const view = useMemo(() => finderView(items, { kind, search, division, group }, storage), [division, group, items, kind, search]);
  const shown = view.groups.reduce((total, current) => total + current.items.length, 0);
  const typed = search.trim();

  const toTop = () => tiles.current?.scrollTo({ top: 0 });
  const changeDivision = (next: FinderDivision) => {
    setDivision(next);
    setGroup(null);
    toTop();
    try { localStorage.setItem(DIVISION_KEY, next); } catch { /* storage unavailable: it lasts this visit */ }
  };
  // A pill shows its tray or place, so a search in the way goes.
  const choose = (next: string | null) => { setGroup(next); setSearch(''); toTop(); };
  // Enter takes the first one found and clears the search for the next, instead of sending the form around the finder
  // (saving the recipe, or cooking).
  const takeFirst = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const first = typed ? view.groups[0]?.items[0] : undefined;
    if (first && !selectedIds.has(first.id)) { onPick(first); setSearch(''); }
  };

  return (
    <div className={forms.finder}>
      {children}
      <div className={forms.finderBar}>
        <input className={ui.input} type="search" value={search} onChange={event => { setSearch(event.target.value); setGroup(null); }} onKeyDown={takeFirst} placeholder="Buscar en tu cocina" aria-label={label} autoComplete="off" enterKeyHint="done" />
        {kinds ? (
          <div className={ui.segmented} role="radiogroup" aria-label="Tipo de elemento">
            {KINDS.map(option => <button key={option.value} type="button" role="radio" className={ui.segment} aria-checked={kind === option.value} onClick={() => { setKind(option.value); setGroup(null); toTop(); }}>{option.label}</button>)}
          </div>
        ) : null}
      </div>
      {view.pills.length > 0 ? (
        <div className={forms.division}>
          <div className={ui.segmented} role="radiogroup" aria-label="Dividir por">
            <button type="button" role="radio" className={ui.segment} aria-checked={division === 'family'} onClick={() => changeDivision('family')}>Tipo</button>
            <button type="button" role="radio" className={ui.segment} aria-checked={division === 'storage'} onClick={() => changeDivision('storage')}>Lugar</button>
          </div>
          <div className={forms.pills} role="radiogroup" aria-label={division === 'family' ? 'Bandeja' : 'Lugar'}>
            <button type="button" role="radio" className={`${ui.chip} ${forms.pill}`} aria-checked={view.group === null} onClick={() => choose(null)}>Todo</button>
            {view.pills.map(pill => (
              <button key={pill.id} type="button" role="radio" className={`${ui.chip} ${forms.pill}`} aria-checked={view.group === pill.id} onClick={() => choose(pill.id)}>{pill.label}</button>
            ))}
          </div>
        </div>
      ) : null}
      <div className={forms.tiles} ref={tiles}>
        {view.groups.map(current => (
          <Fragment key={current.id}>
            {view.titled ? <h5 className={forms.tilesTitle}>{current.label}</h5> : null}
            {current.items.map(item => (
              <button key={item.id} type="button" className={forms.tile} aria-pressed={selectedIds.has(item.id)} onClick={() => onPick(item)}>
                <FoodVisual id={item.id} category={item.cat} kind={item.kind} />
                {item.name}
              </button>
            ))}
          </Fragment>
        ))}
        {shown === 0 ? <p className={forms.emptyTiles}>{items.length === 0 ? 'Primero cargá alimentos en tu cocina.' : typed ? `No hay «${typed}» en tu cocina.` : 'Nada de este tipo todavía.'}</p> : null}
        {onNew ? (
          <button type="button" className={`${forms.tile} ${forms.newTile}`} onClick={() => onNew(typed, kind)}>
            <span className={forms.newMark}><Icon name="plus" size={22} /></span>
            {typed ? `Agregar «${typed}»` : 'Nuevo'}
          </button>
        ) : null}
      </div>
    </div>
  );
}
