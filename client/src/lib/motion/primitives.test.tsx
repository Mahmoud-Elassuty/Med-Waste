import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MotionProvider } from './MotionProvider';
import { HoverLift, Presence, Reveal, RevealGroup, RevealItem } from './primitives';

afterEach(cleanup);

describe('public motion kit', () => {
  it('keeps content available immediately in tests', () => {
    render(<MotionProvider><Reveal><h2>Heading</h2></Reveal><RevealGroup><RevealItem><p>Card</p></RevealItem></RevealGroup><HoverLift><button>Action</button></HoverLift><Presence identity="result"><p>Result</p></Presence></MotionProvider>);
    expect(screen.getByRole('heading', { name: 'Heading' })).toBeInTheDocument();
    expect(screen.getByText('Card')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Action' })).toBeInTheDocument();
    expect(screen.getByText('Result')).toBeInTheDocument();
  });
});
