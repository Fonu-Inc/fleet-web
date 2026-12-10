import {
  describe, expect, it,
} from "vitest";
import {
  bestStopOrder, routeCost,
} from "./stopOrder";

// Road km between Lagos, Ibadan, Lokoja, Ogbomosho, Ilorin and Abuja, from dev's truck matrix.
const NIGERIA = [
  [
    0,
    139,
    534,
    248,
    300,
    764,
  ],
  [
    139,
    0,
    402,
    107,
    159,
    615,
  ],
  [
    554,
    381,
    0,
    380,
    326,
    199,
  ],
  [
    248,
    107,
    380,
    0,
    54,
    510,
  ],
  [
    300,
    160,
    326,
    54,
    0,
    456,
  ],
  [
    781,
    622,
    200,
    510,
    460,
    0,
  ],
];

describe(
  "bestStopOrder",
  () => {
    it(
      "interleaves pickups and deliveries when that is shorter",
      () => {
        const order = bestStopOrder(
          NIGERIA,
          [
            [
              1,
              2,
            ],
            [
              3,
              4,
            ],
          ],
        );
        expect(order).toEqual([
          0,
          1,
          3,
          4,
          2,
          5,
        ]);
        expect(routeCost(
          NIGERIA,
          order,
        )).toBe(825);
      },
    );

    it(
      "never puts a delivery before its pickup",
      () => {
        const order = bestStopOrder(
          NIGERIA,
          [
            [
              2,
              1,
            ],
          ],
        );
        expect(order.indexOf(2)).toBeLessThan(order.indexOf(1));
        expect(order[0]).toBe(0);
        expect(order.at(-1)).toBe(5);
      },
    );

    it(
      "keeps short routes as they are",
      () => {
        expect(bestStopOrder([
          [
            0,
            1,
            2,
          ],
          [
            1,
            0,
            1,
          ],
          [
            2,
            1,
            0,
          ],
        ])).toEqual([
          0,
          1,
          2,
        ]);
      },
    );
  },
);
