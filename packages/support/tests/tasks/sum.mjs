export default function({ numbers, bytes }) {
  return { total: numbers.reduce((sum, each) => sum + each, 0), bytes: Buffer.from(bytes), when: new Date(0) };
}
