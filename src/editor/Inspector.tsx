import { ArrowDown, ArrowUp, Copy, Layers, Replace, Trash2 } from 'lucide-react'
import {
  colors,
  decorations,
  flowers,
  fonts,
  sheets,
  type Details,
  type Page,
  type Item,
  type Album,
} from '../album/model'
import { coats, wings, defaults, type Animals } from '../animals/shapes'
import { plants } from '../album/paper'

type SelectProps<T extends string> = {
  name: string
  value: T
  options: Record<T, string>
  set: (value: T) => void
}
function Choice<T extends string>({ name, value, options, set }: SelectProps<T>) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => set(e.target.value as T)}>
        {Object.keys(options).map((k) => (
          <option value={k} key={k}>
            {options[k as T]}
          </option>
        ))}
      </select>
    </label>
  )
}
function Color({ name, value, set }: { name: string; value: string; set: (color: string) => void }) {
  return (
    <label className="color-choice">
      {name}
      <input type="color" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  )
}
function Slider({
  name,
  value,
  min,
  max,
  set,
}: {
  name: string
  value: number
  min: number
  max: number
  set: (n: number) => void
}) {
  return (
    <label className="slider">
      <span>
        {name}
        <output>{Math.round(value)}</output>
      </span>
      <input
        aria-label={name}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  )
}

function Metadata({ value, set }: { value: Details; set: (change: Partial<Details>) => void }) {
  return (
    <>
      <label>
        Place
        <input
          value={value.place}
          placeholder="Add a location"
          onChange={(e) => set({ place: e.target.value })}
        />
      </label>
      <label>
        Date
        <input type="date" value={value.date} onChange={(e) => set({ date: e.target.value })} />
      </label>
      <div className="people">
        <span>People</span>
        <div>
          {['Him', 'Her'].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={value.people.includes(name)}
              onClick={() =>
                set({
                  people: value.people.includes(name)
                    ? value.people.filter((n) => n !== name)
                    : [...value.people, name],
                })
              }
            >
              {name}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={value.people.includes('Him') && value.people.includes('Her')}
            onClick={() => set({ people: ['Him', 'Her'] })}
          >
            Both
          </button>
        </div>
      </div>
      <label>
        Notes
        <textarea
          aria-label="Notes"
          value={value.notes}
          placeholder="What do you want to remember?"
          onChange={(e) => set({ notes: e.target.value })}
        />
      </label>
    </>
  )
}
export function layerName(item: Item) {
  if (item.kind === 'text') return item.text || 'Text'
  if (item.kind === 'decoration') return decorations[item.design]
  return item.title || (item.asset?.kind === 'video' ? 'Video' : item.asset ? 'Photo' : 'Empty frame')
}
type PageProps = {
  page: Page
  album: Album
  cover: boolean
  setPage: (p: Page, key?: string) => void
  change: (a: Album, key?: string) => void
  choose: (id: string) => void
  fresh: () => void
}
export function PageSettings({ page: p, cover, album, setPage, change, choose, fresh }: PageProps) {
  return (
    <>
      <label>
        {cover ? 'Album title' : 'Page name'}
        <input
          value={p.title}
          placeholder={cover ? 'Our Story' : 'Untitled page'}
          onChange={(e) => {
            const title = e.target.value
            const items = cover
              ? p.items.map((i) => (i.kind === 'text' && i.text === p.title ? { ...i, text: title } : i))
              : p.items
            setPage({ ...p, title, items }, 'title')
          }}
        />
      </label>
      {cover && (
        <label>
          Opening message
          <textarea
            aria-label="Opening message"
            maxLength={140}
            value={album.message}
            placeholder="Leave blank to skip the intro"
            onChange={(e) => change({ ...album, message: e.target.value }, 'message')}
          />
        </label>
      )}
      <Choice
        name="Material"
        value={p.material}
        options={sheets}
        set={(material) => setPage({ ...p, material, color: colors[material] })}
      />
      <Color
        name={cover ? 'Cover color' : 'Page color'}
        value={p.color}
        set={(color) => setPage({ ...p, color }, 'paper')}
      />
      {cover ? (
        <>
          <Color
            name="Ribbon color"
            value={album.ribbon}
            set={(ribbon) => change({ ...album, ribbon }, 'ribbon')}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={album.trim}
              onChange={(e) => change({ ...album, trim: e.target.checked })}
            />{' '}
            Stitched border
          </label>
          <p className="hint">Preview the cover to see the ribbon and binding.</p>
        </>
      ) : (
        <Metadata value={p} set={(patch) => setPage({ ...p, ...patch }, Object.keys(patch)[0])} />
      )}
      <div className="section-label">
        <Layers /> Layers
      </div>
      <div className="layers">
        {[...p.items].reverse().map((item) => (
          <button key={item.id} onClick={() => choose(item.id)}>
            {layerName(item)}
          </button>
        ))}
        {!p.items.length && <p className="hint">Add a photo, video or note to start.</p>}
      </div>
      <button className="soft" onClick={fresh}>
        Start a new album
      </button>
    </>
  )
}
export function FlowerSettings({
  page: p,
  setPage,
  animals = defaults,
  setAnimals,
}: {
  page: Page
  setPage: PageProps['setPage']
  animals?: Animals
  setAnimals: (settings: Animals) => void
}) {
  const f = p.flower
  function patch(next: Partial<Page['flower']>) {
    setPage({ ...p, flower: { ...f, ...next } }, 'flower')
  }
  return (
    <>
      <Choice
        name="Arrangement"
        value={f.species}
        options={flowers}
        set={(species) => patch({ species })}
      />
      {f.species !== 'none' && (
        <>
          <Choice
            name="Animation"
            value={f.motion}
            options={{ bloom: 'Bloom and sway', fade: 'Bloom and fade', still: 'Stay still' }}
            set={(motion) => patch({ motion })}
          />
          <Color name="Petal tint" value={f.tint || '#d59098'} set={(tint) => patch({ tint })} />
          <button className="soft" disabled={!f.tint} onClick={() => patch({ tint: '' })}>
            Use natural colors
          </button>
          <p className="hint">
            In preview, the flowers grow beside this page. Each side of a spread can have a different
            arrangement.
          </p>
        </>
      )}
      <div className="section-label">Animals · whole album</div>
      <Choice
        name="Cat"
        options={{ cycle: 'All three in turn', ...coats, none: 'No cats' }}
        value={animals.cat}
        set={(cat) => setAnimals({ ...animals, cat })}
      />
      <Choice
        name="Butterflies"
        options={{ mixed: 'Mixed flight', ...wings, none: 'No butterflies' }}
        value={animals.butterfly}
        set={(butterfly) => setAnimals({ ...animals, butterfly })}
      />
      <p className="hint">Double-tap Keepsake in the album or preview to show or hide the animals.</p>
    </>
  )
}
type ItemProps = {
  item: Item
  position: number
  total: number
  save: (i: Item, key?: string) => void
  shift: (n: number) => void
  remove: () => void
  duplicate: () => void
  replaceMedia: () => void
}
export function ItemSettings({
  item: i,
  position,
  total,
  save,
  shift,
  remove,
  duplicate,
  replaceMedia,
}: ItemProps) {
  function patch(change: Partial<Item>) {
    save({ ...i, ...change } as Item, i.id + Object.keys(change)[0])
  }
  return (
    <>
      <div className="layer-tools">
        <button
          aria-label="Move layer backward"
          title="Move backward"
          disabled={position === 0}
          onClick={() => shift(-1)}
        >
          <ArrowDown />
        </button>
        <button
          aria-label="Move layer forward"
          title="Move forward"
          disabled={position === total - 1}
          onClick={() => shift(1)}
        >
          <ArrowUp />
        </button>
        <button aria-label="Duplicate layer" title="Duplicate" onClick={duplicate}>
          <Copy />
        </button>
        <button aria-label="Delete layer" title="Delete" onClick={remove}>
          <Trash2 />
        </button>
      </div>
      {i.kind === 'photo' && (
        <>
          <button className="soft" onClick={replaceMedia}>
            <Replace />
            {i.asset ? 'Replace media' : 'Add media'}
          </button>
          <label>
            Memory name
            <input
              value={i.title}
              placeholder="Name this memory"
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <Choice
            name="Frame"
            value={i.style}
            options={{
              instant: 'Polaroid',
              print: 'White border',
              taped: 'Taped Polaroid',
              plain: 'No frame',
            }}
            set={(style) => patch({ style })}
          />
          {i.style !== 'plain' && (
            <label className="check">
              <input
                type="checkbox"
                checked={i.caption}
                onChange={(e) => patch({ caption: e.target.checked })}
              />
              Show name on print
            </label>
          )}
          {i.asset && (
            <details>
              <summary>Crop photo</summary>
              <Slider
                name="Magnification"
                min={100}
                max={350}
                value={i.zoom * 100}
                set={(v) => patch({ zoom: v / 100 })}
              />
              <Slider
                name="Horizontal focus"
                min={0}
                max={100}
                value={i.focusX}
                set={(focusX) => patch({ focusX })}
              />
              <Slider
                name="Vertical focus"
                min={0}
                max={100}
                value={i.focusY}
                set={(focusY) => patch({ focusY })}
              />
            </details>
          )}
          <Metadata value={i} set={patch} />
          <p className="hint">Leave the place, date or people empty to use the page’s details.</p>
        </>
      )}
      {i.kind === 'text' && (
        <>
          <label>
            Text
            <textarea
              aria-label="Text"
              value={i.text}
              onChange={(e) => patch({ text: e.target.value })}
              autoFocus
            />
          </label>
          <Choice name="Lettering" value={i.font} options={fonts} set={(font) => patch({ font })} />
          <Choice
            name="Paper"
            value={i.paper}
            options={{
              bare: 'Write on page',
              scrap: 'Torn note',
              label: 'Paper strip',
              embossed: 'Embossed',
            }}
            set={(paper) => patch({ paper })}
          />
          <Choice
            name="Alignment"
            value={i.align}
            options={{ left: 'Left', center: 'Center', right: 'Right' }}
            set={(align) => patch({ align })}
          />
          <Slider name="Text size" min={10} max={240} value={i.size} set={(size) => patch({ size })} />
          <Color name="Ink" value={i.color} set={(color) => patch({ color })} />
        </>
      )}
      {i.kind === 'decoration' && (
        <>
          <Choice
            name="Decoration"
            value={i.design}
            options={decorations}
            set={(design) => patch({ design })}
          />
          {!(i.design in plants) && (
            <Color name="Color" value={i.color} set={(color) => patch({ color })} />
          )}
        </>
      )}
      <details open>
        <summary>Position & size</summary>
        <Slider name="Rotation" min={-180} max={180} value={i.angle} set={(angle) => patch({ angle })} />
        <Slider name="Width" min={36} max={1440} value={i.w} set={(w) => patch({ w })} />
        <Slider name="Height" min={30} max={1760} value={i.h} set={(h) => patch({ h })} />
        <Slider
          name="Left"
          min={-Math.round(i.w * 0.75)}
          max={890}
          value={i.x}
          set={(x) => patch({ x })}
        />
        <Slider
          name="Top"
          min={-Math.round(i.h * 0.75)}
          max={1090}
          value={i.y}
          set={(y) => patch({ y })}
        />
      </details>
    </>
  )
}
