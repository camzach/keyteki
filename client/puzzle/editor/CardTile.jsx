import React from 'react';
import classNames from 'classnames';

import { groupRuns } from '../../scenario/editor';

export const CARD_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-2';

export const cardLabel = (item) => (typeof item === 'string' ? item : item.card);

const defaultSignature = (item) => (typeof item === 'string' ? item : JSON.stringify(item));

export const groupCardRuns = (items, signature = defaultSignature, keyOf) =>
    groupRuns(items, signature, keyOf);

export const duplicateRunEnd = (items, run) => [
    ...items.slice(0, run.index + run.count),
    ...items.slice(run.index + run.count - 1)
];

export const removeRunEnd = (items, run) => items.filter((_, i) => i !== run.index + run.count - 1);

const IconButton = ({ className, ...props }) => (
    <button
        type='button'
        className={classNames('shrink-0 px-1 hover:underline', className)}
        {...props}
    />
);

const CardTile = ({
    label,
    lookup,
    detail,
    count = 1,
    expanded,
    onToggle,
    onDuplicate,
    onRemove,
    onMoveBack,
    onMoveForward,
    dragProps,
    dragging,
    removeLabel,
    className,
    children
}) => {
    const known = lookup(label);
    const name = known?.name || label;
    const heading = (
        <>
            {onToggle && (
                <span aria-hidden='true' className='w-3 shrink-0 text-xs text-ink-dim'>
                    {expanded ? '▾' : '▸'}
                </span>
            )}
            <span
                className={classNames('truncate font-medium', !known && 'text-danger')}
                title={known ? undefined : 'Unknown card'}
            >
                {name}
            </span>
            {count > 1 && <span className='shrink-0 text-xs text-ink-dim'>{`×${count}`}</span>}
        </>
    );

    return (
        <div
            className={classNames(
                'flex min-w-0 flex-col rounded-md border border-border/80 bg-surface/70 text-sm',
                expanded && children && 'col-span-full',
                dragging && 'opacity-40',
                className
            )}
            {...dragProps}
        >
            <div className='flex items-start gap-0.5 p-1.5'>
                {onToggle ? (
                    <button
                        type='button'
                        className='flex min-w-0 flex-1 flex-col text-left'
                        aria-expanded={!!expanded}
                        aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`}
                        onClick={onToggle}
                    >
                        <span className='flex items-center gap-1'>{heading}</span>
                        {detail && (
                            <span className='truncate pl-4 text-xs text-ink-dim'>{detail}</span>
                        )}
                    </button>
                ) : (
                    <div className='flex min-w-0 flex-1 flex-col'>
                        <span className='flex items-center gap-1'>{heading}</span>
                        {detail && <span className='truncate text-xs text-ink-dim'>{detail}</span>}
                    </div>
                )}
                {onMoveBack && (
                    <IconButton
                        className='text-ink-dim hover:text-ink'
                        aria-label={`Move ${name} left`}
                        title='Move left'
                        onClick={onMoveBack}
                    >
                        ◂
                    </IconButton>
                )}
                {onMoveForward && (
                    <IconButton
                        className='text-ink-dim hover:text-ink'
                        aria-label={`Move ${name} right`}
                        title='Move right'
                        onClick={onMoveForward}
                    >
                        ▸
                    </IconButton>
                )}
                {onDuplicate && (
                    <IconButton
                        className='text-ink-dim hover:text-ink'
                        aria-label={`Add another ${name}`}
                        title='Add another copy'
                        onClick={onDuplicate}
                    >
                        +
                    </IconButton>
                )}
                <IconButton
                    className='text-danger'
                    aria-label={removeLabel || `${count > 1 ? 'Remove one' : 'Remove'} ${name}`}
                    title={count > 1 ? 'Remove one copy' : 'Remove'}
                    onClick={onRemove}
                >
                    ×
                </IconButton>
            </div>
            {expanded && children && (
                <div className='border-t border-border/40 p-2'>{children}</div>
            )}
        </div>
    );
};

CardTile.displayName = 'CardTile';

export default CardTile;
