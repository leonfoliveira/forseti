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
}
