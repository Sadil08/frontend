// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LESSONS, totalMarks } from '@/content/lessons';
import LessonPlayer from '../LessonPlayer';

afterEach(() => { cleanup(); window.localStorage.clear(); });

const lesson = LESSONS[0];
const pick = (step: number, i: number) => fireEvent.click(screen.getByRole('button', { name: lesson.steps[step].choices[i].text }));

describe('lessons', () => {
  it('has one real answer and a reason for every choice', () => {
    for (const l of LESSONS) {
      for (const s of l.steps) {
        expect(s.choices[s.answer]).toBeTruthy();
        expect(new Set(s.choices.map((c) => c.text)).size).toBe(s.choices.length);
        expect(s.choices.every((c) => c.why.length > 0)).toBe(true);
      }
      expect(l.finalQuestions.every((q) => totalMarks(q) > 0)).toBe(true);
    }
  });

  it('explains a wrong choice and holds the student until it is right', () => {
    render(<LessonPlayer lesson={lesson} />);
    pick(0, 1);
    expect(screen.getByText(lesson.steps[0].choices[1].why)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next step' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: new RegExp('^3x² − 6x( ✓)?$') }));
    expect(screen.getByRole('button', { name: 'Next step' })).toBeTruthy();
  });

  it('adds up the ticked marks against the scheme, and keeps the notes', () => {
    render(<LessonPlayer lesson={lesson} />);
    lesson.steps.forEach((s, i) => {
      pick(i, s.answer);
      fireEvent.click(screen.getByRole('button', { name: /Next step|Exam-style questions/ }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Show the mark scheme' }));
    const boxes = screen.getAllByRole('checkbox');
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[1]);
    expect(screen.getByText(`2 / ${totalMarks(lesson.finalQuestions[0])}`)).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'flat means zero' } });
    expect(window.localStorage.getItem('lesson-notes:stationary-points')).toBe('flat means zero');
  });
});
