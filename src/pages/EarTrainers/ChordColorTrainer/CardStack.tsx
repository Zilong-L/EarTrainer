import React from 'react';
import Button from '@components/Button';

interface Chord {
  degree: string;
  chordType: string;
}

interface CardStackProps {
  currentChord: Chord | null;
  disabledChords: string[];
  filteredChords: Chord[];
  setActiveChord: (chordName: string) => void;
  isAdvance: string;
  gameStarted: boolean;
}

const isCorrect = (chordName: string, currentChord: Chord | null): boolean => {
  if (!currentChord) return false;
  return chordName === `${currentChord.degree}${currentChord.chordType}`;
};

const CardStack: React.FC<CardStackProps> = ({
  currentChord,
  disabledChords,
  filteredChords,
  setActiveChord,
  isAdvance,
  gameStarted,
}) => {
  if (!gameStarted) return null;
  return (
    <div>
      <div className="grid grid-cols-3 lg:grid-cols-5 gap-4 mb-4">
        {filteredChords.map(chord => {
          // const noteName = Tone.Frequency(rootNote + chord.distance, 'midi').toNote().slice(0, -1);
          const chordName = `${chord.degree}${chord.chordType}`;
          const isCorrectAnswer = isCorrect(chordName, currentChord);
          return (
            <Button
              key={chordName}
              variant="primary"
              onClick={() => setActiveChord(chordName)}
              className={`h-16 text-2xl relative transition-colors ${isAdvance != 'No' && isCorrectAnswer ? 'bg-green-500' : ''} `}
              disabled={disabledChords.some(
                disabledChord => chordName === disabledChord
              )}
            >
              {chordName}
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default CardStack;
