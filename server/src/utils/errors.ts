export function fault(status: number, message: string) {
  return Object.assign(new Error(message), { status, public: true });
}
