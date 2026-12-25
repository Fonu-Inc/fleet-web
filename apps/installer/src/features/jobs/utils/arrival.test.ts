import {
  describe, expect, it,
} from "vitest";
import { createArrivalCheck } from "./arrival";

const SITE: [number, number] = [
  6.6,
  3.35,
];

/** A position `meters` north of the site, `seconds` into the drive. */
function at(seconds: number, meters: number, {
  accuracy = 10, speed = 0 as number | null,
} = {}) {
  return {
    timestamp: seconds * 1000,
    coords: {
      latitude: SITE[0] + meters / 111_195, longitude: SITE[1], accuracy, speed,
    } as GeolocationCoordinates,
  };
}

function run(...positions: ReturnType<typeof at>[]) {
  const check = createArrivalCheck([SITE]);
  return positions.map(check);
}

describe(
  "createArrivalCheck",
  () => {
    it(
      "needs a second good position at least 10 seconds after the first",
      () => {
        expect(run(at(
          0,
          20,
        ))).toEqual([false]);
        expect(run(
          at(
            0,
            20,
          ),
          at(
            9,
            20,
          ),
          at(
            10,
            20,
          ),
        )).toEqual([
          false,
          false,
          true,
        ]);
      },
    );

    it(
      "does not count the same position handed over again",
      () => {
        expect(run(
          at(
            0,
            20,
          ),
          at(
            0,
            20,
          ),
        )).toEqual([
          false,
          false,
        ]);
      },
    );

    it(
      "starts the wait again after moving away, moving fast or losing accuracy",
      () => {
        const against = [
          at(
            5,
            200,
          ),
          at(
            5,
            20,
            { speed: 8 },
          ),
          at(
            5,
            20,
            { accuracy: 90 },
          ),
        ];
        for (const position of against) {
          expect(run(
            at(
              0,
              20,
            ),
            position,
            at(
              11,
              20,
            ),
            at(
              21,
              20,
            ),
          )).toEqual([
            false,
            false,
            false,
            true,
          ]);
        }
      },
    );

    it(
      "ignores driving past, with or without a speed from the browser",
      () => {
        for (const speed of [
          8,
          null,
        ]) {
          expect(run(...[
            0,
            4,
            8,
            12,
            16,
            20,
          ].map(s => at(
            s,
            80 - s * 8,
            { speed },
          )))).not.toContain(true);
        }
      },
    );

    it(
      "works speed out from the positions when the browser gives none",
      () => {
        const quiet = { speed: null };
        // The first has nothing to be measured against, so the wait starts at the second.
        expect(run(
          at(
            0,
            20,
            quiet,
          ),
          at(
            5,
            22,
            quiet,
          ),
          at(
            12,
            21,
            quiet,
          ),
          at(
            15,
            20,
            quiet,
          ),
        )).toEqual([
          false,
          false,
          false,
          true,
        ]);
      },
    );

    it(
      "allows drift up to 80 m only once near",
      () => {
        expect(run(
          at(
            0,
            40,
          ),
          at(
            10,
            70,
          ),
        )).toEqual([
          false,
          true,
        ]);
        expect(run(
          at(
            0,
            70,
          ),
          at(
            10,
            70,
          ),
        )).toEqual([
          false,
          false,
        ]);
      },
    );

    it(
      "never accepts poor accuracy",
      () => {
        expect(run(
          at(
            0,
            5,
            { accuracy: 60 },
          ),
          at(
            15,
            5,
            { accuracy: 60 },
          ),
        )).toEqual([
          false,
          false,
        ]);
      },
    );

    it(
      "accepts the end of the road when the site itself is further in",
      () => {
        const check = createArrivalCheck([
          [
            7,
            4,
          ],
          SITE,
        ]);
        expect([
          at(
            0,
            10,
          ),
          at(
            10,
            10,
          ),
        ].map(check)).toEqual([
          false,
          true,
        ]);
      },
    );
  },
);
