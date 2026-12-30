import React, { useState } from 'react';
import { useSelector } from 'react-redux';

import Field from '../../Components/Site/Field';
import { searchCards } from '../../scenario/editor';

const MAX_QUANTITY = 40;

const parseQuantity = (text) => Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(Number(text)) || 1));

const CardPicker = ({ onPick, placeholder = 'Search cards', label }) => {
    const cards = useSelector((state) => state.cards.cards);
    const [query, setQuery] = useState('');
    const [quantity, setQuantity] = useState('1');
    const results = searchCards(cards, query);

    const pick = (card) => {
        onPick(card.id, parseQuantity(quantity));
        setQuery('');
        setQuantity('1');
    };

    return (
        <div className='relative flex items-end gap-1'>
            <div className='min-w-0 flex-1'>
                <Field
                    label={label}
                    aria-label={label ? undefined : placeholder}
                    placeholder={placeholder}
                    value={query}
                    onValueChange={setQuery}
                    size='sm'
                />
            </div>
            <div className='w-14 shrink-0'>
                <Field
                    aria-label='Quantity'
                    title='How many copies to add'
                    type='number'
                    min={1}
                    max={MAX_QUANTITY}
                    value={quantity}
                    onValueChange={setQuantity}
                    size='sm'
                />
            </div>
            {results.length > 0 && (
                <ul className='absolute top-full z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-border bg-overlay shadow-lg'>
                    {results.map((card) => (
                        <li key={card.id}>
                            <button
                                type='button'
                                className='flex w-full justify-between gap-2 px-2 py-1 text-left text-sm hover:bg-surface'
                                onClick={() => pick(card)}
                            >
                                <span className='truncate'>{card.name}</span>
                                <span className='shrink-0 text-ink-dim'>
                                    {[card.house, card.type].filter(Boolean).join(' ')}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

CardPicker.displayName = 'CardPicker';

export default CardPicker;
