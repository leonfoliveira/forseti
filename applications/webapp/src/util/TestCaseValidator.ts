import Papa from "papaparse";

export class TestCaseValidator {
  /**
   * Counts the test cases (non-empty rows) of a CSV file.
   * Resolves to null when the file cannot be parsed.
   */
  static count(testCases: File): Promise<number | null> {
    return new Promise((resolve) => {
      Papa.parse(testCases, {
        skipEmptyLines: true,
        complete(results) {
          if (results.errors.length > 0) {
            return resolve(null);
          }
          resolve(results.data.length);
        },
        error() {
          resolve(null);
        },
      });
    });
  }

  /**
   * Utility function to validate test cases file.
   * Rules:
   *  - Must be a CSV file
   *  - Must have at least one row
   *  - Each row must have exactly two columns
   */
  static validate(testCases: File): Promise<boolean> {
    return new Promise((resolve) => {
      Papa.parse(testCases, {
        complete(results) {
          const data = results.data as string[][];
          const errors = results.errors;

          if (errors.length > 0) {
            return resolve(false);
          }

          if (data.length === 0) {
            return resolve(false);
          }

          for (let i = 0; i < data.length; i++) {
            const line = data[i];

            if (line.length !== 2) {
              resolve(false);
              return;
            }
          }

          resolve(true);
        },
        error() {
          resolve(false);
        },
      });
    });
  }
}
