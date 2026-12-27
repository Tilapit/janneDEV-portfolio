/** Name and text pairs, ruled like the lists on the front page. */
export default function Rows({ items }: { items: { name: string; text: string }[] }) {
  return (
    <dl className="list case-rows">
      {items.map((i) => (
        <div key={i.name} className="row">
          <dt>{i.name}</dt>
          <dd>{i.text}</dd>
        </div>
      ))}
    </dl>
  );
}
