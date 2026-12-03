Closes #45

Historia: [US-8] Caducar reservas vencidas (épica E2, R6 y R12).

Spec: `openspec/changes/us-8-caducar-reservas/specs/mantenimiento-reservas/spec.md` (archivada en `openspec/changes/archive/` al fusionar).

| Criterio | Test |
|---|---|
| CA1 la reserva caducada libera el vehículo | `apps/api/test/e2-us-8.test.ts` · `[US-8] CA1` |
| CA1b límite de vencimiento en la función pura | `apps/api/test/e2-us-8.test.ts` · `[US-8] CA1b` |
| CA2 desbloquear tras la caducidad | `apps/api/test/e2-us-8.test.ts` · `[US-8] CA2` |
| CA3 una reserva vigente no caduca | `apps/api/test/e2-us-8.test.ts` · `[US-8] CA3` |
| CA4 una reserva consumida no se toca | `apps/api/test/e2-us-8.test.ts` · `[US-8] CA4` |
| CA5 tras caducar, otra persona puede reservar | `apps/api/test/e2-us-8.test.ts` · `[US-8] CA5` |

Veredicto del revisor: tests `TESTS OK` (`docs/trabajo/revisiones/US-8-tests-v1.md`); código `APPROVED` (`docs/trabajo/revisiones/US-8-code-v1.md`). El revisor no pudo ejecutar `npm test` en su sesión: la ejecución en CI queda pendiente de confirmar.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
