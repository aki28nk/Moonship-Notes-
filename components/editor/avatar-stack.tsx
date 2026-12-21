import { initials } from "@/lib/utils";

interface Person {
  name: string;
  color: string;
}

export function AvatarStack({ people, size = 32 }: { people: Person[]; size?: number }) {
  const visible = people.slice(0, 4);
  return (
    <div className="flex -space-x-2" aria-label={`Shared with ${people.map((person) => person.name).join(", ")}`}>
      {visible.map((person) => (
        <span
          key={person.name}
          title={person.name}
          style={{
            width: size,
            height: size,
            backgroundColor: person.color,
            borderColor: "#F5EED8",
            fontSize: size * 0.32,
          }}
          className="grid shrink-0 place-items-center rounded-full border-2 font-bold text-ink"
        >
          {initials(person.name)}
        </span>
      ))}
      {people.length > visible.length ? (
        <span
          style={{ width: size, height: size, borderColor: "#F5EED8", fontSize: size * 0.3 }}
          className="grid shrink-0 place-items-center rounded-full border-2 bg-ink font-bold text-card-cream"
        >
          +{people.length - visible.length}
        </span>
      ) : null}
    </div>
  );
}
