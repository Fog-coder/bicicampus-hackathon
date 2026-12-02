import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from './App';

it('muestra el título y el selector de usuario de demo', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'BiciCampus' })).toBeTruthy();
  expect(screen.getByLabelText('Usuario de demo')).toBeTruthy();
});
