import React from 'react';

interface Props {
  index: string;
  title: string;
}

export function SectionHeader({ index, title }: Props) {
  return (
    <div className="test">
      <span>{index}</span>
      <h2>{title}</h2>
    </div>
  );
}
