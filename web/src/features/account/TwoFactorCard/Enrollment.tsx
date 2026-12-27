export interface Enrollment {
  secret: string;
  otpauthUri: string;
  qrModules: string[];
  expiresInSeconds: number;
}
