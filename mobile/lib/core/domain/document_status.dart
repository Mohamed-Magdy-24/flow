/// Wire values sent by the API for a document, as a closed enum.
enum DocumentStatus {
  draft('DRAFT'),
  inReview('IN_REVIEW'),
  approved('APPROVED'),
  paid('PAID'),
  rejected('REJECTED'),
  cancelled('CANCELLED'),
  unknown('');

  const DocumentStatus(this.wire);
  final String wire;

  static DocumentStatus fromWire(Object? value) => switch (value) {
        'DRAFT' => draft,
        'IN_REVIEW' => inReview,
        'APPROVED' => approved,
        'PAID' => paid,
        'REJECTED' => rejected,
        'CANCELLED' => cancelled,
        _ => unknown,
      };

  bool get isTerminal => switch (this) {
        approved || paid || rejected || cancelled => true,
        draft || inReview || unknown => false,
      };
  bool get isOpen => !isTerminal && this != unknown;
}
