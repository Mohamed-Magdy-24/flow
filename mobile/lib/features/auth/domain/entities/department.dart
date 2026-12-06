/// A department offered by the registration form, grouped under its factory.
class Department {
  const Department({required this.id, required this.siteCode, required this.nameEn, required this.nameAr});

  factory Department.fromJson(Map<String, dynamic> json) => Department(
        id: json['id'] as String,
        siteCode: json['siteCode'] as String,
        nameEn: json['nameEn'] as String,
        nameAr: json['nameAr'] as String,
      );

  final String id;
  final String siteCode;
  final String nameEn;
  final String nameAr;

  String name({required bool arabic}) => arabic ? nameAr : nameEn;
}
