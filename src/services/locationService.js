import { collection, getDocs } from "firebase/firestore";

import { db } from "../../config/firebase";

export const getTowerName = (location) =>
  String(location.towerName || "Unnamed Tower").trim() || "Unnamed Tower";

export const getTowerKey = (location) => getTowerName(location).toLowerCase();

export const getAssignedTowers = (locations) => {
  const towers = new Map();

  locations.forEach((location) => {
    const key = getTowerKey(location);
    if (!towers.has(key)) {
      towers.set(key, { key, name: getTowerName(location) });
    }
  });

  return Array.from(towers.values());
};

export const getAvailableLocations = async () => {
  const [floorsSnapshot, countersSnapshot] = await Promise.all([
    getDocs(collection(db, "floors")),
    getDocs(collection(db, "counters")),
  ]);
  const countersByFloor = new Map();

  countersSnapshot.docs.forEach((counterSnapshot) => {
    const counter = counterSnapshot.data();
    if (!counter.floorId || counter.isActive === false) return;

    const counters = countersByFloor.get(counter.floorId) || [];
    counters.push({
      id: counterSnapshot.id,
      name: counter.counterName || counter.name || "Counter",
    });
    countersByFloor.set(counter.floorId, counters);
  });

  return floorsSnapshot.docs
    .filter((floorSnapshot) => floorSnapshot.data().isActive !== false)
    .map((floorSnapshot) => {
      const floor = floorSnapshot.data();
      const counters = countersByFloor.get(floorSnapshot.id) || [];

      return {
        floorId: floorSnapshot.id,
        floorName: floor.floorName || floor.name || "Floor",
        towerName: getTowerName(floor),
        counters,
        counterIds: counters.map((counter) => counter.id),
      };
    });
};
