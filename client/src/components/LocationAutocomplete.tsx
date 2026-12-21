import { useState } from 'react';
import {
  searchCities,
  searchLocalities,
  type CityDefinition,
  type LocalityDefinition,
} from '@vibelease/shared';
import { MapPin, Search } from 'lucide-react';

interface CitySelectorProps {
  value: string;
  onChange: (cityName: string) => void;
  placeholder?: string;
}

export function CityAutocomplete({
  value,
  onChange,
  placeholder = 'Search city (e.g. Bengaluru, Gurgaon, Pune)...',
}: CitySelectorProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const results: CityDefinition[] = searchCities(query);

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-muted absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={open ? query : value}
          onFocus={() => {
            setQuery('');
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full pl-8 pr-3 py-2 rounded-xl border border-border bg-surface text-sm"
        />
      </div>

      {open && (
        <ul className="absolute z-40 mt-1 w-full max-h-56 overflow-y-auto bg-surface border border-border rounded-xl shadow-sm divide-y divide-border/60">
          {results.length === 0 ? (
            <li className="px-3 py-2 text-xs text-muted">No matching supported city</li>
          ) : (
            results.map((city) => (
              <li key={city.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(city.name);
                    setQuery('');
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-forest-soft/50 flex items-center justify-between"
                >
                  <span className="font-medium text-charcoal">{city.name}</span>
                  <span className="text-muted">{city.state}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

interface LocalityAutocompleteProps {
  city: string;
  selected: string[];
  onToggle: (localityName: string) => void;
  max?: number;
  placeholder?: string;
}

export function LocalityAutocomplete({
  city,
  selected,
  onToggle,
  max = 6,
  placeholder = 'Search locality, district, or landmark...',
}: LocalityAutocompleteProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const results: LocalityDefinition[] = searchLocalities(city, query);

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <div className="relative flex items-center">
          <MapPin className="w-3.5 h-3.5 text-muted absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholder}
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-border bg-surface text-sm"
          />
        </div>

        {open && (
          <ul className="absolute z-40 mt-1 w-full max-h-56 overflow-y-auto bg-surface border border-border rounded-xl shadow-sm divide-y divide-border/60">
            {results.length === 0 ? (
              <li className="px-3 py-2 text-xs text-muted">
                No matching locality in {city}
              </li>
            ) : (
              results.map((loc) => {
                const isSelected = selected.includes(loc.name);
                const disabled = !isSelected && selected.length >= max;
                return (
                  <li key={loc.id}>
                    <button
                      type="button"
                      disabled={disabled}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (!disabled) {
                          onToggle(loc.name);
                          setQuery('');
                        }
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-forest-soft/50 disabled:opacity-40 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-medium text-charcoal">{loc.name}</span>
                        {loc.districts?.length ? (
                          <span className="text-muted ml-1.5">· {loc.districts.join(', ')}</span>
                        ) : null}
                      </div>
                      {isSelected && <span className="text-forest font-medium">Selected</span>}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((locName) => (
            <button
              key={locName}
              type="button"
              onClick={() => onToggle(locName)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-forest text-white text-xs font-medium hover:bg-forest-dark"
            >
              {locName}
              <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

