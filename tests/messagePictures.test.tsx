// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import MessageMarkdown from '@/components/chat/shared/MessageMarkdown';

const ELSEWHERE = '![Zion](https://parks.example/zion.png?chat=secret)';
const STORED = '![Zion](http://localhost:8000/media/zion.png)';

afterEach(cleanup);

it.each(['full', 'basic'] as const)(
  'asks no other site for a picture in a %s message',
  async features => {
    render(<MessageMarkdown content={`${ELSEWHERE}\n\n${STORED}`} features={features} />);
    const link = await screen.findByRole('link', { name: 'Zion (picture on parks.example)' });
    expect(link.getAttribute('href')).toBe('https://parks.example/zion.png?chat=secret');
    const shown = [...document.querySelectorAll('img')].map(picture => picture.src);
    expect(shown).toEqual(['http://localhost:8000/media/zion.png']);
  }
);

it('shows no link for a picture that is still being written', () => {
  render(<MessageMarkdown content="Here it is: ![Zion](https://parks.exa" streaming />);
  expect(screen.queryByRole('link')).toBeNull();
});
