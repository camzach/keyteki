import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { Button } from '@heroui/react';

import Field from '../../Components/Site/Field';
import Panel from '../../Components/Site/Panel';
import SelectField from '../../Components/Site/SelectField';
import Toggle from '../../Components/Site/Toggle';
import { KEY_COLORS, MAX_HOUSES, ZONES, moveSlice, newKey } from '../../scenario/editor';
import CardPicker from './CardPicker';
import CardTile, { CARD_GRID, duplicateRunEnd, groupCardRuns, removeRunEnd } from './CardTile';
import InPlayCardRow from './InPlayCardRow';

const ZONE_LABELS = {
    inPlay: 'In play (battleline / artifacts, left to right)',
    hand: 'Hand',
    deck: 'Deck (top first)',
    discard: 'Discard (top first)',
    purged: 'Purged',
    archives: 'Archives'
};

const plainSig = (item) => item;

const inPlaySig = (entry, expanded) => {
    if (expanded.has(entry._key)) {
        return `open-${entry._key}`;
    }

    const { _key, ...rest } = entry; // eslint-disable-line no-unused-vars
    return JSON.stringify(rest);
};

const PlainZone = ({ zone, entries, lookup, onChange }) => {
    const runs = groupCardRuns(entries, plainSig);

    return (
        <div className={CARD_GRID}>
            {runs.map((run, runIndex) => (
                <CardTile
                    key={run.key}
                    label={run.item}
                    count={run.count}
                    lookup={lookup}
                    removeLabel={`Remove ${lookup(run.item)?.name || run.item} from ${zone}`}
                    onMoveBack={
                        runIndex > 0
                            ? () =>
                                  onChange(
                                      moveSlice(
                                          entries,
                                          run.index,
                                          run.count,
                                          runs[runIndex - 1].index
                                      )
                                  )
                            : undefined
                    }
                    onMoveForward={
                        runIndex < runs.length - 1
                            ? () =>
                                  onChange(
                                      moveSlice(
                                          entries,
                                          run.index,
                                          run.count,
                                          runs[runIndex + 1].index + runs[runIndex + 1].count
                                      )
                                  )
                            : undefined
                    }
                    onDuplicate={() => onChange(duplicateRunEnd(entries, run))}
                    onRemove={() => onChange(removeRunEnd(entries, run))}
                />
            ))}
        </div>
    );
};

const copyInPlayEntry = (entry) => ({
    ...entry,
    _key: newKey(),
    tokens: entry.tokens && { ...entry.tokens },
    upgrades:
        entry.upgrades && entry.upgrades.map((up) => (typeof up === 'string' ? up : { ...up })),
    under: entry.under && [...entry.under]
});

const PlayerEditor = ({ title, player, lookup, onChange }) => {
    const factions = useSelector((state) => state.cards.factions);
    const houseItems = Object.values(factions || {}).map((faction) => ({
        id: faction.value,
        label: faction.name
    }));

    const set = (patch) => onChange({ ...player, ...patch });
    const [dragStart, setDragStart] = useState(null);
    const [expanded, setExpanded] = useState(() => new Set());

    const toggleHouse = (house) => {
        const houses = player.houses.includes(house)
            ? player.houses.filter((h) => h !== house)
            : [...player.houses, house].slice(0, MAX_HOUSES);

        set({ houses, house: houses.includes(player.house) ? player.house : '' });
    };

    const addToZone = (zone, cardId, quantity = 1) => {
        const added = Array.from({ length: quantity }, () =>
            zone === 'inPlay' ? { _key: newKey(), card: cardId } : cardId
        );

        set({ [zone]: [...player[zone], ...added] });
    };

    const duplicateInPlayRun = (run) => {
        const copies = [...player.inPlay];
        copies.splice(
            run.index + run.count,
            0,
            copyInPlayEntry(player.inPlay[run.index + run.count - 1])
        );
        set({ inPlay: copies });
    };

    const updateInPlay = (index, patch) => {
        set({
            inPlay: player.inPlay.map((entry, i) => (i === index ? { ...entry, ...patch } : entry))
        });
    };

    const moveInPlayRun = (run, toIndex) => {
        set({ inPlay: moveSlice(player.inPlay, run.index, run.count, toIndex) });
    };

    const dropOnRun = (target) => {
        if (dragStart && target.index !== dragStart.index) {
            moveInPlayRun(
                dragStart,
                target.index > dragStart.index ? target.index + target.count : target.index
            );
        }
        setDragStart(null);
    };

    const inPlayRuns = groupCardRuns(
        player.inPlay,
        (entry) => inPlaySig(entry, expanded),
        (entry) => entry._key
    );

    const toggleExpanded = (key) => {
        setExpanded((current) => {
            const next = new Set(current);

            if (!next.delete(key)) {
                next.add(key);
            }

            return next;
        });
    };

    return (
        <Panel title={title}>
            <div className='flex flex-col gap-3'>
                <div className='flex flex-wrap items-end gap-3'>
                    <div className='w-24'>
                        <Field
                            label='Amber'
                            type='number'
                            min={0}
                            max={99}
                            value={String(player.amber)}
                            onValueChange={(amber) => set({ amber })}
                        />
                    </div>
                    <div className='w-24'>
                        <Field
                            label='Chains'
                            type='number'
                            min={0}
                            max={24}
                            value={String(player.chains)}
                            onValueChange={(chains) => set({ chains })}
                        />
                    </div>
                    {KEY_COLORS.map((color) => (
                        <div key={color} className='pb-2'>
                            <Toggle
                                isSelected={player.keys[color]}
                                onValueChange={(forged) =>
                                    set({ keys: { ...player.keys, [color]: forged } })
                                }
                            >
                                {`${color[0].toUpperCase()}${color.slice(1)} key forged`}
                            </Toggle>
                        </div>
                    ))}
                </div>

                <div className='flex flex-col gap-1'>
                    <span className='text-sm text-ink-dim'>
                        Houses (up to {MAX_HOUSES}): {player.houses.length} selected
                    </span>
                    <div className='flex flex-wrap gap-1'>
                        {houseItems.map((house) => (
                            <Button
                                key={house.id}
                                size='sm'
                                variant={player.houses.includes(house.id) ? 'primary' : 'ghost'}
                                onPress={() => toggleHouse(house.id)}
                            >
                                {house.label}
                            </Button>
                        ))}
                    </div>
                    <div className='w-56'>
                        <SelectField
                            label='House chosen first turn'
                            items={player.houses.map((id) => ({
                                id,
                                label: houseItems.find((h) => h.id === id)?.label || id
                            }))}
                            value={player.house || null}
                            onChange={(house) => set({ house })}
                            placeholder='Select a house'
                        />
                    </div>
                </div>

                {ZONES.map((zone) => (
                    <div key={zone} className='flex flex-col gap-1'>
                        <div className='flex items-center justify-between gap-2'>
                            <span className='text-sm font-medium'>
                                {ZONE_LABELS[zone]} ({player[zone].length})
                            </span>
                            <div className='w-56'>
                                <CardPicker
                                    placeholder='Add card...'
                                    onPick={(cardId, quantity) => addToZone(zone, cardId, quantity)}
                                />
                            </div>
                        </div>
                        {zone === 'inPlay' ? (
                            <div className={CARD_GRID}>
                                {inPlayRuns.map((run, runIndex) => (
                                    <InPlayCardRow
                                        key={run.key}
                                        entry={run.item}
                                        count={run.count}
                                        lookup={lookup}
                                        open={expanded.has(run.item._key)}
                                        onToggle={() => toggleExpanded(run.item._key)}
                                        dragging={dragStart?.index === run.index}
                                        dragProps={
                                            expanded.has(run.item._key)
                                                ? undefined
                                                : {
                                                      draggable: true,
                                                      onDragStart: () =>
                                                          setDragStart({
                                                              index: run.index,
                                                              count: run.count
                                                          }),
                                                      onDragEnd: () => setDragStart(null),
                                                      onDragOver: (event) => event.preventDefault(),
                                                      onDrop: () => dropOnRun(run)
                                                  }
                                        }
                                        onMoveBack={
                                            runIndex > 0
                                                ? () =>
                                                      moveInPlayRun(
                                                          run,
                                                          inPlayRuns[runIndex - 1].index
                                                      )
                                                : undefined
                                        }
                                        onMoveForward={
                                            runIndex < inPlayRuns.length - 1
                                                ? () =>
                                                      moveInPlayRun(
                                                          run,
                                                          inPlayRuns[runIndex + 1].index +
                                                              inPlayRuns[runIndex + 1].count
                                                      )
                                                : undefined
                                        }
                                        onDuplicate={() => duplicateInPlayRun(run)}
                                        onUpdate={(patch) => updateInPlay(run.index, patch)}
                                        onRemove={() =>
                                            set({
                                                inPlay: removeRunEnd(player.inPlay, run)
                                            })
                                        }
                                    />
                                ))}
                            </div>
                        ) : (
                            <PlainZone
                                zone={zone}
                                entries={player[zone]}
                                lookup={lookup}
                                onChange={(entries) => set({ [zone]: entries })}
                            />
                        )}
                    </div>
                ))}
            </div>
        </Panel>
    );
};

PlayerEditor.displayName = 'PlayerEditor';

export default PlayerEditor;
