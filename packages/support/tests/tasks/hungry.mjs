export default function() {
  const held = [];

  for(;;)
    held.push(new Array(1_000_000).fill(Math.random()));
}
