import React from 'react';
import { Button } from '@heroui/react';

import Field from '../../Components/Site/Field';
import SelectField from '../../Components/Site/SelectField';
import Toggle from '../../Components/Site/Toggle';
import { LOCATIONS, newKey } from '../../scenario/editor';
import CardPicker from './CardPicker';

const TYPE_ITEMS = [
    { id: 'keys', label: 'Keys' },
    { id: 'amber', label: 'Amber' },
    { id: 'card', label: 'Card location' }
];

const PLAYER_ITEMS = [
    { id: '1', label: 'You (Player 1)' },
    { id: '2', label: 'Opponent (Player 2)' }
];

const DEFAULTS = {
    keys: { count: 1 },
    amber: { min: 6 },
    card: { card: '', location: 'play area' }
};

const LOCATION_ITEMS = LOCATIONS.map((loc) => ({ id: loc, label: loc }));

const GoalEditor = ({ goals, onChange }) => {
    const update = (index, patch) => {
        onChange(goals.map((g, i) => (i === index ? { ...g, ...patch } : g)));
    };

    const remove = (index) => {
        onChange(goals.filter((_, i) => i !== index));
    };

    const add = () => {
        onChange([...goals, { _key: newKey(), type: 'amber', min: 6 }]);
    };

    return (
        <div className='flex flex-col gap-3'>
            <div className='flex items-center justify-between'>
                <span className='text-sm text-ink-dim'>
                    Conditions that solve the puzzle. Leave empty for the default goal (forge a
                    key).
                </span>
                <Button size='sm' variant='primary' onPress={add}>
                    Add Goal Condition
                </Button>
            </div>

            {goals.map((goal, index) => (
                <div
                    key={goal._key}
                    className='flex flex-wrap items-end gap-2 rounded-md border border-border/60 bg-surface/50 p-2'
                >
                    <div className='w-36'>
                        <SelectField
                            label='Type'
                            items={TYPE_ITEMS}
                            value={goal.type}
                            onChange={(key) =>
                                onChange(
                                    goals.map((g, i) =>
                                        i === index
                                            ? {
                                                  _key: g._key,
                                                  type: key,
                                                  player: g.player,
                                                  ...DEFAULTS[key]
                                              }
                                            : g
                                    )
                                )
                            }
                        />
                    </div>
                    <div className='w-44'>
                        <SelectField
                            label='Player'
                            items={PLAYER_ITEMS}
                            value={String(goal.player || 1)}
                            onChange={(key) => update(index, { player: Number(key) })}
                        />
                    </div>

                    {goal.type === 'keys' && (
                        <div className='w-24'>
                            <Field
                                label='Keys count'
                                type='number'
                                min={0}
                                max={3}
                                value={String(goal.count ?? 1)}
                                onValueChange={(v) => update(index, { count: v })}
                            />
                        </div>
                    )}

                    {goal.type === 'amber' && (
                        <>
                            <div className='w-24'>
                                <Field
                                    label='Min'
                                    type='number'
                                    min={0}
                                    max={99}
                                    value={goal.min === undefined ? '' : String(goal.min)}
                                    onValueChange={(v) => update(index, { min: v })}
                                />
                            </div>
                            <div className='w-24'>
                                <Field
                                    label='Max'
                                    type='number'
                                    min={0}
                                    max={99}
                                    value={goal.max === undefined ? '' : String(goal.max)}
                                    onValueChange={(v) => update(index, { max: v })}
                                />
                            </div>
                        </>
                    )}

                    {goal.type === 'card' && (
                        <>
                            <div className='min-w-48 flex-1'>
                                <CardPicker
                                    label={`Card: ${goal.card || '(pick one)'}`}
                                    placeholder='Search card...'
                                    onPick={(cardId) => update(index, { card: cardId })}
                                />
                            </div>
                            <div className='w-40'>
                                <SelectField
                                    label='Location'
                                    items={LOCATION_ITEMS}
                                    value={goal.location || 'play area'}
                                    onChange={(key) => update(index, { location: key })}
                                />
                            </div>
                            <div className='flex items-center pb-2'>
                                <Toggle
                                    isSelected={goal.not}
                                    onValueChange={(not) => update(index, { not })}
                                >
                                    Not in location
                                </Toggle>
                            </div>
                        </>
                    )}

                    <Button size='sm' variant='danger' onPress={() => remove(index)}>
                        Remove
                    </Button>
                </div>
            ))}
        </div>
    );
};

GoalEditor.displayName = 'GoalEditor';

export default GoalEditor;
