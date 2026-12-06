// Collections (H10, @coven-js/collections since H24): an Array with Laravel's methods, reading items by a key or a function, none changing it
// but each().
import { check } from "@coven-js/suite/check";

const { Collection } = await import("@coven-js/collections");

const invoices = Collection.make([
  { id: 1, status: "sent", total: 100, contact: "Ama", at: new Date("2026-03-01") },
  { id: 2, status: "paid", total: "250", contact: "Kofi", at: new Date("2026-01-01") },
  { id: 3, status: "sent", total: 50, contact: "Ama", at: null },
]);

check("make(): an Array, a Collection", Array.isArray(invoices) && invoices instanceof Collection && invoices.length == 3 && JSON.stringify(Collection.make([1, 2])) == "[1,2]");
check("map(), filter() and slice() give collections; all() a plain array", invoices.map(item => item.id) instanceof Collection && invoices.filter(item => item.total).count() == 3 && invoices.slice(1) instanceof Collection && !(invoices.all() instanceof Collection) && invoices.all().length == 3);
check("first() and last(), with a test, or null", invoices.first().id == 1 && invoices.last().id == 3 && invoices.first(item => item.status == "paid").id == 2 && invoices.last(item => item.status == "sent").id == 3 && invoices.first(() => false) === null && new Collection().first() === null && new Collection().last() === null);
check("isEmpty(), isNotEmpty(), count()", new Collection().isEmpty() && invoices.isNotEmpty() && invoices.count() == 3);
check("pluck()", invoices.pluck("contact").join() == "Ama,Kofi,Ama");
check("keyBy(): a Map, the last of a key kept", invoices.keyBy("contact").get("Ama").id == 3 && invoices.keyBy(item => item.id * 10).get(20).contact == "Kofi");
const groups = invoices.groupBy("status");
check("groupBy(): a Map of collections, in the order each first appears", [...groups.keys()].join() == "sent,paid" && groups.get("sent").pluck("id").join() == "1,3" && groups.get("sent") instanceof Collection);
check("sum(), avg(), min(), max(): by a key or function, text that's a number counted", invoices.sum("total") == 400 && invoices.avg("total") == 400 / 3 && invoices.min("total") == 50 && invoices.max(item => item.id) == 3 && Collection.make([1, 2, 3]).sum() == 6 && new Collection().avg() === null && new Collection().max() === null);
check("where(): by value, or an operator", invoices.where("status", "sent").pluck("id").join() == "1,3" && invoices.where("id", ">=", 2).pluck("id").join() == "2,3" && invoices.where("status", "!=", "sent").count() == 1);
check("firstWhere(), whereIn(), whereNotIn()", invoices.firstWhere("contact", "Kofi").id == 2 && invoices.firstWhere("contact", "Yaw") === null && invoices.whereIn("id", [1, 3]).count() == 2 && invoices.whereNotIn("id", [1, 3]).pluck("id").join() == "2");
check("sortBy(): smallest first, null first, dates by time; sortByDesc(); a new collection", invoices.sortBy("at").pluck("id").join() == "3,2,1" && invoices.sortByDesc("id").pluck("id").join() == "3,2,1" && invoices.sortBy(item => item.contact).pluck("id").join() == "1,3,2" && invoices.pluck("id").join() == "1,2,3");
check("unique(): by a key, the first kept; or items themselves", invoices.unique("contact").pluck("id").join() == "1,2" && Collection.make([1, 1, 2]).unique().join() == "1,2");
check("chunk()", JSON.stringify(Collection.make([1, 2, 3, 4, 5]).chunk(2)) == "[[1,2],[3,4],[5]]" && Collection.make([1]).chunk(2)[0] instanceof Collection);
check("contains(): a test or a value; partition()", invoices.contains(item => item.total == 50) && Collection.make([1, 2]).contains(2) && !Collection.make([1, 2]).contains(3) && invoices.partition(item => item.status == "sent").map(part => part.count()).join() == "2,1");
let seen = 0;
check("each(): until the callback gives back false, giving the collection back", invoices.each(item => { seen++; return item.id < 2; }) === invoices && seen == 2);
