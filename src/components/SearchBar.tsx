import Form from 'next/form';
import { useId } from 'react';

/**
 * A plain GET form: works before JavaScript loads (the browser just goes to /jobs?q=...).
 * next/form upgrades it to a client-side navigation once JavaScript is ready.
 */
export function SearchBar({ q = '', location = '' }: { q?: string; location?: string }) {
  const id = useId(); // the home page and /jobs can both be mounted (one hidden), so ids must differ
  return (
    <Form action="/jobs" role="search" className="card flex flex-col gap-2 p-2 shadow-sm sm:flex-row">
      <label className="sr-only" htmlFor={`${id}q`}>
        Job title, skill or keyword
      </label>
      <input id={`${id}q`} name="q" defaultValue={q} placeholder="Job title, skill or keyword" className="input border-0" />
      <label className="sr-only" htmlFor={`${id}loc`}>
        Location
      </label>
      <input id={`${id}loc`} name="location" defaultValue={location} placeholder="City (e.g. Bengaluru)" className="input border-0 sm:max-w-56" />
      <button className="btn btn-primary sm:px-6">Search</button>
    </Form>
  );
}
