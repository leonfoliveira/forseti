export interface PostgresConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  passwordSecretArn: string;
  ssl: boolean;
}
