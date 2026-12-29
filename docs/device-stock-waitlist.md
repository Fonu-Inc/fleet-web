# Device stock waitlist

## Pay-first device orders

Customers pay first, and nothing is set aside before payment. On
`/devices/requests` (`DeviceOrders`, `OrderDevicesDialog`), the customer picks a
pickup point, a model and a quantity, sees what is available
(`GET /auth/device-orders/stock`) and presses Pay. One call (`POST
/auth/device-orders`) creates the order and starts payment. Units other orders
are paying for count as not available, and the screens never say or hint that
another customer is paying, nor give a time to check again. When there isn't
enough (before Pay, or `409 NOT_ENOUGH_STOCK` at Pay) the customer gets exactly
two choices: pick another model, or wait. Only waiting joins the waiting list
(`/auth/device-orders/waitlist`), and nothing is held for a waiting customer.
When stock comes in they pay like anyone else. Order states are shown in plain
words (`ORDER_STATE_LABEL`). After a failed or expired order the customer
starts a new one. The screens name no payment provider. On return from the
payment page, the order id kept in sessionStorage is checked again with
`/verify`.

When trackers can't be allocated after payment (a late payment, or the units
ran out), the order goes to `choosing` with `missingQuantity`. There is no
credit and nothing more to pay. Its row offers "Choose trackers", which opens
`ChooseTrackersDialog`: any model in stock at the pickup point for the same
quantity, sent with `POST device-orders/:id/choose {modelId}`. On
`NOT_ENOUGH_STOCK` the customer stays in the dialog and picks again. The row
also offers waiting for the original model (`POST`/`DELETE device-orders/:id/wait`,
shown by `waiting`). `STOCK_AVAILABLE` opens the dialog instead. The order stays
`choosing` until the customer chooses.

During sign-up the plan is never charged again. `StockShortfallCard` uses the
shortfall routes (`device-stock/shortfall`, `.../resolve`) for the missing
trackers only. The remainder can only wait (`remainder: "waitlist"`), and
there is no refund.

When an order is allocated, its row opens installation booking
(`StockInstallationBooking`). A pay-first order is its own request and offer,
so the order id is used for both in the `device-stock/requests/:id/installations`
routes. The setup request recorded under the same id is left out of the older
requests list, so the order isn't shown twice.

During sign-up, `SignupTrackers` on the payment step (once it is paid) lists the
application's tracker orders (`GET onboarding/applications/:id/device-orders`).
If pay is refused with `409 NOT_ENOUGH_STOCK {lines}`, `PayRefusedCard` offers
only another model (the device-requests editor) or waiting
(`device-stock/join`).

The platform allocates the trackers. In the partner portal, the Device Orders
tab (`PaidOrders`) lists paid orders with their status and allocated units, and
needs nothing from the partner. "Change trackers" swaps one, some or all units
for free units of the same model from the partner's stock. The swaps go in one
all-or-nothing `POST …/orders/:id/swaps`, and the quantity never changes. Free
units can be searched by IMEI ending. A unit locks once its installer sets out,
and while or after it is fitted (`lock`). Locked units come after the others,
with a lock and the reason, and offer no change. If every unit is locked, the
change action is hidden. When paid trackers didn't reach the customer
(`transferFailedAt`), the dialog shows `transferProblem` and one "Send again"
button (`POST …/orders/:id/resend`). Partners no longer approve requests.
They still assign paid units by hand when an automatic assignment fails.

## Earlier flow

Requests made before pay-first keep the flow below until they finish.

The platform Device Inventory keeps its existing model catalog table. Its new
summary and Stock Waitlist tab use the Auth stock APIs. Main app and public
onboarding use the same model catalog. The main app serves /stock-offer/:id
outside the tenant login flow; the token in the email link authorizes only
that one request and is sent as X-Application-Token.

The backend owns each physical unit's state. Available stock becomes held for
an exact model and order, then paid only on provider confirmation, and finally
assigned by a platform admin. Do not simulate this with browser storage or
copy the Supabase demo. The checkout amount returned by the server covers the
current batch, not the unsupplied quantities. Existing Device Requests retain
newest-first order; the Stock Waitlist is oldest first.

Public onboarding reviews the locked-in application model separately from
customer-selected substitutes. The review endpoint discloses quantities and
pricing; it neither assigns hardware nor creates a charge. The payment API
rechecks the reviewed model mix and total before it creates a single physical
hold. Same-manufacturer matches come first; drop to other manufacturers only
when there is no eligible same-manufacturer option. Only paid model/quantity
lines are carried into the installation step. The unfilled quantity remains
against the original model in the existing waitlist.

The design app (10 Dec 2026) dropped the payment step from My Device Requests:
devices are covered by the subscription. The tenant tracker therefore shows no
"Review and pay" links; the customer email still opens the stock offer after
sign-in while the backend keeps its payment gate. Admin does not receive the
customer checkout URL. Once a batch is bookable, the request's details dialog
shows "Schedule Your Installation": the tenant picks an available slot at the
pickup point and one vehicle per device. Each batch gets its own Installer Jobs
entry. No appointment is created for a waitlisted remainder.
