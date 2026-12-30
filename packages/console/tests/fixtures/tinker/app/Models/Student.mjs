import { Model } from "@coven-js/coven";

export default class Student extends Model.table("coven_tinker_students", { timestamps: false, hidden: ["secret"] }) {}
