import React, { useState } from 'react';
import { Button } from '@heroui/react';

import Field from '../../Components/Site/Field';
import SelectField from '../../Components/Site/SelectField';
import Toggle from '../../Components/Site/Toggle';
import { BASIC_TOKENS, KNOWN_TOKENS, moveSlice, normaliseTokenName } from '../../scenario/editor';
import CardPicker from './CardPicker';
import CardTile, {
    CARD_GRID,
    cardLabel,
    duplicateRunEnd,
    groupCardRuns,
    removeRunEnd
} from './CardTile';

const OWNER_ITEMS = [
    { id: 'self', label: 'Controller (Default)' },
    { id: '1', label: 'Player 1' },
    { id: '2', label: 'Player 2' }
];

const clampTokenCount = (value) => Math.min(99, Math.max(1, Math.trunc(Number(value)) || 1));

const TokenCountField = ({ type, count, onCommit }) => {
    const [text, setText] = useState(String(count));

    return (
        <Field
            label={type}
            type='number'
            min={1}
            max={99}
            value={text}
            onValueChange={(value) => {
                setText(value);
                if (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 99) {
                    onCommit(Number(value));
                }
            }}
            onBlur={() => {
                const clamped = clampTokenCount(text);
                setText(String(clamped));
                onCommit(clamped);
            }}
        />
    );
};

const upgradeSig = (item) => (typeof item === 'string' ? item : JSON.stringify(item));

const InPlayCardRow = ({
    entry,
    count,
    lookup,
    open,
    onToggle,
    dragging,
    dragProps,
    onMoveBack,
    onMoveForward,
    onUpdate,
    onDuplicate,
    onRemove
}) => {
    const tokens = entry.tokens || {};
    const upgrades = entry.upgrades || [];
    const under = entry.under || [];

    const upgradeRuns = groupCardRuns(upgrades, upgradeSig);
    const underRuns = groupCardRuns(under, (item) => item);

    const setToken = (type, count) => {
        const next = { ...tokens, [type]: Number(count) || 0 };
        if (!next[type]) {
            delete next[type];
        }
        onUpdate({ tokens: next });
    };

    const toggleFlag = (flag) => {
        setToken(flag, tokens[flag] ? 0 : 1);
    };

    const [customName, setCustomName] = useState('');
    const otherTokens = Object.keys(tokens).filter((type) => !BASIC_TOKENS.includes(type));
    const customToken = normaliseTokenName(customName);

    const addOtherToken = (type) => {
        if (type && !tokens[type]) {
            setToken(type, 1);
        }
    };

    const addCustomToken = () => {
        addOtherToken(customToken);
        setCustomName('');
    };

    const addUpgrade = (cardId, quantity = 1) => {
        onUpdate({ upgrades: [...upgrades, ...Array(quantity).fill(cardId)] });
    };

    const addUnder = (cardId, quantity = 1) => {
        onUpdate({ under: [...under, ...Array(quantity).fill(cardId)] });
    };

    const summary = [
        entry.exhausted && 'exhausted',
        entry.damage > 0 && `${entry.damage} damage`,
        tokens.amber > 0 && `${tokens.amber} amber`,
        tokens.power > 0 && `+${tokens.power} power`,
        ...['ward', 'stun', 'enrage'].filter((flag) => tokens[flag]),
        ...otherTokens.map((type) => `${tokens[type]} ${type}`),
        upgrades.length > 0 &&
            `upgrades: ${upgrades.map((up) => lookup(cardLabel(up))?.name || cardLabel(up)).join(', ')}`,
        under.length > 0 && `${under.length} under`,
        entry.owner && `owner: P${entry.owner}`
    ].filter(Boolean);

    return (
        <CardTile
            label={entry.card}
            count={count}
            lookup={lookup}
            detail={summary.join(' · ')}
            expanded={open}
            onToggle={onToggle}
            dragging={dragging}
            dragProps={dragProps}
            onMoveBack={onMoveBack}
            onMoveForward={onMoveForward}
            onDuplicate={onDuplicate}
            onRemove={onRemove}
        >
            {open && (
                <>
                    <div className='flex flex-wrap items-center gap-3'>
                        <div className='w-20'>
                            <Field
                                label='Damage'
                                type='number'
                                min={0}
                                max={99}
                                value={String(entry.damage || 0)}
                                onValueChange={(damage) =>
                                    onUpdate({ damage: Number(damage) || 0 })
                                }
                            />
                        </div>
                        <div className='w-20'>
                            <Field
                                label='Amber'
                                type='number'
                                min={0}
                                max={99}
                                value={String(tokens.amber || 0)}
                                onValueChange={(count) => setToken('amber', count)}
                            />
                        </div>
                        <div className='w-20'>
                            <Field
                                label='+1 Power'
                                type='number'
                                min={0}
                                max={99}
                                value={String(tokens.power || 0)}
                                onValueChange={(count) => setToken('power', count)}
                            />
                        </div>
                        <div className='flex items-center gap-2 pt-4'>
                            <Toggle
                                isSelected={!!entry.exhausted}
                                onValueChange={(exhausted) => onUpdate({ exhausted })}
                            >
                                Exhausted
                            </Toggle>
                            <Toggle
                                isSelected={!!tokens.ward}
                                onValueChange={() => toggleFlag('ward')}
                            >
                                Ward
                            </Toggle>
                            <Toggle
                                isSelected={!!tokens.stun}
                                onValueChange={() => toggleFlag('stun')}
                            >
                                Stun
                            </Toggle>
                            <Toggle
                                isSelected={!!tokens.enrage}
                                onValueChange={() => toggleFlag('enrage')}
                            >
                                Enrage
                            </Toggle>
                        </div>
                        <div className='w-40'>
                            <SelectField
                                label='Original Owner'
                                items={OWNER_ITEMS}
                                value={entry.owner ? String(entry.owner) : 'self'}
                                onChange={(key) =>
                                    onUpdate({ owner: key === 'self' ? undefined : Number(key) })
                                }
                            />
                        </div>
                    </div>

                    <div className='mt-1 flex flex-col gap-1 border-t border-border/40 pt-1'>
                        <div className='flex flex-wrap items-end gap-2'>
                            <span className='pb-2 text-xs font-medium text-ink-dim'>
                                Other tokens:
                            </span>
                            {otherTokens.map((type) => (
                                <div key={type} className='flex items-end gap-1'>
                                    <div className='w-24'>
                                        <TokenCountField
                                            type={type}
                                            count={tokens[type]}
                                            onCommit={(count) => setToken(type, count)}
                                        />
                                    </div>
                                    <Button
                                        size='sm'
                                        variant='ghost'
                                        aria-label={`Remove ${type} tokens`}
                                        onPress={() => setToken(type, 0)}
                                    >
                                        ×
                                    </Button>
                                </div>
                            ))}
                        </div>
                        <div className='flex flex-wrap items-end gap-1'>
                            {KNOWN_TOKENS.filter((type) => !tokens[type]).map((type) => (
                                <Button
                                    key={type}
                                    size='sm'
                                    variant='ghost'
                                    onPress={() => addOtherToken(type)}
                                >
                                    {`+ ${type}`}
                                </Button>
                            ))}
                            <div className='w-40'>
                                <Field
                                    aria-label='Custom token name'
                                    placeholder='Custom token...'
                                    value={customName}
                                    onValueChange={setCustomName}
                                />
                            </div>
                            <Button
                                size='sm'
                                variant='primary'
                                isDisabled={!customToken || customToken === 'armor'}
                                onPress={addCustomToken}
                            >
                                Add Token
                            </Button>
                        </div>

                        <div className='flex flex-col gap-1'>
                            <div className='flex items-center justify-between gap-2'>
                                <span className='text-xs font-medium text-ink-dim'>
                                    Upgrades ({upgrades.length})
                                </span>
                                <div className='w-44'>
                                    <CardPicker
                                        placeholder='Attach upgrade...'
                                        onPick={addUpgrade}
                                    />
                                </div>
                            </div>
                            <div className={CARD_GRID}>
                                {upgradeRuns.map((run, runIndex) => (
                                    <CardTile
                                        key={run.key}
                                        label={cardLabel(run.item)}
                                        count={run.count}
                                        lookup={lookup}
                                        onMoveBack={
                                            runIndex > 0
                                                ? () =>
                                                      onUpdate({
                                                          upgrades: moveSlice(
                                                              upgrades,
                                                              run.index,
                                                              run.count,
                                                              upgradeRuns[runIndex - 1].index
                                                          )
                                                      })
                                                : undefined
                                        }
                                        onMoveForward={
                                            runIndex < upgradeRuns.length - 1
                                                ? () =>
                                                      onUpdate({
                                                          upgrades: moveSlice(
                                                              upgrades,
                                                              run.index,
                                                              run.count,
                                                              upgradeRuns[runIndex + 1].index +
                                                                  upgradeRuns[runIndex + 1].count
                                                          )
                                                      })
                                                : undefined
                                        }
                                        onDuplicate={() =>
                                            onUpdate({
                                                upgrades: duplicateRunEnd(upgrades, run)
                                            })
                                        }
                                        onRemove={() =>
                                            onUpdate({
                                                upgrades: removeRunEnd(upgrades, run)
                                            })
                                        }
                                    />
                                ))}
                            </div>
                        </div>

                        <div className='flex flex-col gap-1'>
                            <div className='flex items-center justify-between gap-2'>
                                <span className='text-xs font-medium text-ink-dim'>
                                    Cards under ({under.length})
                                </span>
                                <div className='w-44'>
                                    <CardPicker
                                        placeholder='Place card under...'
                                        onPick={addUnder}
                                    />
                                </div>
                            </div>
                            <div className={CARD_GRID}>
                                {underRuns.map((run, runIndex) => (
                                    <CardTile
                                        key={run.key}
                                        label={run.item}
                                        count={run.count}
                                        lookup={lookup}
                                        onMoveBack={
                                            runIndex > 0
                                                ? () =>
                                                      onUpdate({
                                                          under: moveSlice(
                                                              under,
                                                              run.index,
                                                              run.count,
                                                              underRuns[runIndex - 1].index
                                                          )
                                                      })
                                                : undefined
                                        }
                                        onMoveForward={
                                            runIndex < underRuns.length - 1
                                                ? () =>
                                                      onUpdate({
                                                          under: moveSlice(
                                                              under,
                                                              run.index,
                                                              run.count,
                                                              underRuns[runIndex + 1].index +
                                                                  underRuns[runIndex + 1].count
                                                          )
                                                      })
                                                : undefined
                                        }
                                        onDuplicate={() =>
                                            onUpdate({
                                                under: duplicateRunEnd(under, run)
                                            })
                                        }
                                        onRemove={() =>
                                            onUpdate({
                                                under: removeRunEnd(under, run)
                                            })
                                        }
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </CardTile>
    );
};

InPlayCardRow.displayName = 'InPlayCardRow';

export default InPlayCardRow;
