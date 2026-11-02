interface PlaceholderProps {
  title?: string;
}

const Placeholder = ({ title }: PlaceholderProps) => {
  const displayTitle = title || 'Page';

  return (
    <div style={{ padding: '48px 24px', textAlign: 'center' }}>
      <h1 style={{ fontSize: '28px', fontWeight: '600', color: '#1a1a1a', margin: '0 0 8px 0' }}>
        {displayTitle}
      </h1>
      <p style={{ color: '#666', margin: '0 0 24px 0' }}>This page is under development.</p>
    </div>
  );
};

export default Placeholder;