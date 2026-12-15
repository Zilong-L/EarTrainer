import React from 'react';
import { Frequency } from 'tone';
import { isCorrect } from '@utils/GameLogics';
import {
  SolfegeMapping,
  shortcuts,
} from '@EarTrainers/DegreeTrainer/Constants';
import Button from '@components/Button';

interface Note {
  symbol: string;
  distance: number;
}

interface CardStackProps {
  currentNote: string;
  disabledNotes: string[];
  filteredNotes: Note[];
  isAdvance: string;
  setActiveNote: (note: string) => void;
  rootNote: string;
  isHandfree: boolean;
  useSolfege: boolean;
  bpm: number;
  gameState: string;
}

const CardStack: React.FC<CardStackProps> = ({
  currentNote,
  disabledNotes,
  filteredNotes,
  isAdvance,
  setActiveNote,
  rootNote,
  // isHandfree,
  useSolfege,

  gameState,
}) => {
  if (gameState === 'end') return null;
  return (
    <div className="grid grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
      {filteredNotes.map(note => {
        const noteName = Frequency(
          Frequency(rootNote).toMidi() + note.distance,
          'midi'
        ).toNote();
        const isCorrectAnswer =
          isCorrect(noteName, currentNote) && isAdvance !== 'No';
        const isDisabled = disabledNotes.some(
          disabledNote => noteName.slice(0, -1) === disabledNote.slice(0, -1)
        );

        return (
          <Button
            key={note.symbol}
            onClick={() => setActiveNote(noteName)}
            variant="primary"
            className={`h-16 w-full text-2xl relative transition-[background-color] duration-[300ms] ${isCorrectAnswer ? 'bg-green-500 text-white' : ''} ${isDisabled ? 'opacity-50' : ''}`}
            disabled={isDisabled}
            data-note={noteName.slice(0, -1)}
          >
            {useSolfege
              ? SolfegeMapping[note.symbol as keyof typeof SolfegeMapping] ||
                note.symbol
              : note.symbol}
            <small className="hidden lg:block">
              {shortcuts[note.symbol as keyof typeof shortcuts]}
            </small>
          </Button>
        );
      })}
    </div>
  );
};

export default CardStack;
