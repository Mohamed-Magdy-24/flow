/// A department offered by the registration form, grouped under its factory.
class Department {
  const Department({
    required this.id,
    required this.siteCode,
    required this.nameEn,
    required this.nameAr,
  });

  final String id;
  final String siteCode;
  final String nameEn;
  final String nameAr;

  String name({required bool arabic}) => arabic ? nameAr : nameEn;
}
