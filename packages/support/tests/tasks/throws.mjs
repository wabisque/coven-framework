export default function({ kind }) {
  if(kind == "range")
    throw new RangeError("Too far.");

  throw "a string, not an Error";
}
